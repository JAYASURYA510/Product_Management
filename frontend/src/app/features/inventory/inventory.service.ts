import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  InventoryDistributorOption,
  InventoryProductOption,
  StockTransactionPayload,
  StockTransactionType,
} from './inventory.models';

interface RawProductItem {
  id?: number;
  productId?: number;
  Id?: number;
  ProductId?: number;
  productName?: string | null;
  ProductName?: string | null;
  productCode?: string | null;
  ProductCode?: string | null;
  isActive?: boolean;
  IsActive?: boolean;
}

interface RawDistributorItem {
  distributorId?: string;
  id?: string;
  DistributorId?: string;
  Id?: string;
  distributorName?: string | null;
  name?: string | null;
  DistributorName?: string | null;
  Name?: string | null;
  distributorType?: string | null;
  type?: string | null;
  DistributorType?: string | null;
  Type?: string | null;
  isActive?: boolean;
  IsActive?: boolean;
}

export interface InventoryLookups {
  products: InventoryProductOption[];
  distributors: InventoryDistributorOption[];
}

@Injectable({
  providedIn: 'root',
})
export class InventoryService {
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);

  loadLookups(tenantId: string): Observable<InventoryLookups> {
    return forkJoin({
      products: this.apiService
        .list(`Product/${tenantId}/GetProducts?isActive=true`)
        .pipe(map((response) => this.mapProducts(response))),
      distributors: this.apiService
        .list(`Distributor/${tenantId}/GetActiveDistributors`)
        .pipe(
          map((response) => this.mapDistributors(response, false)),
          switchMap((activeList) =>
            activeList.length > 0
              ? of(activeList)
              : this.apiService
                  .list(`Distributor/${tenantId}/GetAllDistributors`)
                  .pipe(map((allResponse) => this.mapDistributors(allResponse, true))),
          ),
          catchError(() =>
            this.apiService
              .list(`Distributor/${tenantId}/GetAllDistributors`)
              .pipe(map((allResponse) => this.mapDistributors(allResponse, true))),
          ),
        ),
    });
  }

  submitTransaction(
    tenantId: string,
    type: StockTransactionType,
    payload: StockTransactionPayload,
  ): Observable<unknown> {
    const endpoint =
      type === 'IMPORT'
        ? `StockTransaction/${tenantId}/Import`
        : `StockTransaction/${tenantId}/Export`;
    return this.apiService.create(endpoint, payload);
  }

  filterDistributorsForType(
    all: ReadonlyArray<InventoryDistributorOption>,
    type: StockTransactionType,
  ): InventoryDistributorOption[] {
    const matched = all.filter((item) => {
      const distType = item.distributorType.trim().toUpperCase();
      if (!distType) {
        return true;
      }
      if (type === 'IMPORT') {
        return distType === 'SUPPLIER' || distType === 'BOTH';
      }
      return distType === 'CUSTOMER' || distType === 'BOTH';
    });
    return matched.length > 0 ? matched : [...all];
  }

  resolveTenantId(): string | null {
    const user = this.authService.currentUser() as {
      tenantId?: unknown;
      TenantId?: unknown;
    } | null;
    const authTenant = user?.tenantId ?? user?.TenantId;
    if (typeof authTenant === 'string' && authTenant.trim().length > 0) {
      return authTenant.trim();
    }
    if (typeof authTenant === 'number') {
      return String(authTenant);
    }

    try {
      const stored = JSON.parse(globalThis.localStorage?.getItem('pm_current_user') || '{}');
      const userTenant = stored?.tenantId ?? stored?.TenantId ?? stored?.tenant_id;
      if (userTenant !== undefined && userTenant !== null && String(userTenant).trim() !== '') {
        return String(userTenant).trim();
      }
      const fallback =
        globalThis.localStorage?.getItem('pm_tenant_id') ??
        globalThis.localStorage?.getItem('tenantId');
      if (fallback && fallback.trim().length > 0) {
        return fallback.trim();
      }
    } catch {
      return null;
    }
    return null;
  }

  getCurrentUserId(): number | null {
    const authId = this.authService.currentUser()?.id;
    let rawId: unknown = authId;
    if (rawId === undefined || rawId === null) {
      try {
        const stored = JSON.parse(globalThis.localStorage?.getItem('pm_current_user') || '{}');
        rawId = stored?.id ?? stored?.userId;
      } catch {
        rawId = null;
      }
    }
    const numericId = Number(rawId);
    return Number.isInteger(numericId) && numericId > 0 ? numericId : null;
  }

  extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const apiMessage = (err.error as { message?: unknown } | null)?.message;
      if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
        return apiMessage;
      }
      if (err.status === 0) {
        return `${fallback} Cannot reach the backend API (${err.url ?? 'server'}). Ensure the backend API is running.`;
      }
      if (err.status === 404) {
        return `${fallback} Endpoint not found (404): ${err.url ?? ''}`.trim();
      }
      if (err.status === 403) {
        return `${fallback} Access forbidden (403).`;
      }
      if (err.status >= 500) {
        return `${fallback} Server error (${err.status}).`;
      }
    }
    return fallback;
  }

  isFailureResponse(response: unknown): boolean {
    return (
      typeof response === 'object' &&
      response !== null &&
      'success' in response &&
      (response as { success?: unknown }).success === false
    );
  }

  readResponseMessage(response: unknown): string | null {
    if (typeof response === 'object' && response !== null && 'message' in response) {
      const msg = (response as { message?: unknown }).message;
      return typeof msg === 'string' && msg.trim().length > 0 ? msg : null;
    }
    return null;
  }

  private mapProducts(response: unknown): InventoryProductOption[] {
    return this.unwrapList<RawProductItem>(response)
      .map((item) => {
        const id = item?.id ?? item?.productId ?? item?.Id ?? item?.ProductId;
        const active = item?.isActive ?? item?.IsActive;
        const name = String(item?.productName ?? item?.ProductName ?? '').trim();
        const code = String(item?.productCode ?? item?.ProductCode ?? '').trim();
        if (id == null || !name || active === false) {
          return null;
        }
        return {
          id: Number(id),
          productName: name,
          productCode: code || null,
          displayLabel: code ? `${name} (${code})` : name,
        };
      })
      .filter((item): item is InventoryProductOption => item !== null);
  }

  private mapDistributors(
    response: unknown,
    onlyActiveFlag: boolean,
  ): InventoryDistributorOption[] {
    return this.unwrapList<RawDistributorItem>(response)
      .map((item) => {
        const distributorId =
          item?.distributorId ?? item?.id ?? item?.DistributorId ?? item?.Id;
        const active = item?.isActive ?? item?.IsActive;
        const name = String(
          item?.distributorName ??
            item?.name ??
            item?.DistributorName ??
            item?.Name ??
            '',
        ).trim();
        const type = String(
          item?.distributorType ??
            item?.type ??
            item?.DistributorType ??
            item?.Type ??
            '',
        )
          .trim()
          .toUpperCase();
        if (!distributorId || !name || (onlyActiveFlag && active === false)) {
          return null;
        }
        return {
          distributorId: String(distributorId),
          distributorName: name,
          distributorType: type,
          displayLabel: type ? `${name} (${this.formatTypeLabel(type)})` : name,
        };
      })
      .filter((item): item is InventoryDistributorOption => item !== null);
  }

  private formatTypeLabel(type: string): string {
    switch (type.toUpperCase()) {
      case 'SUPPLIER':
        return 'Supplier';
      case 'CUSTOMER':
        return 'Customer';
      case 'BOTH':
        return 'Both';
      default:
        return type;
    }
  }

  private unwrapList<T>(response: unknown): T[] {
    if (Array.isArray(response)) {
      return response as T[];
    }
    if (response && typeof response === 'object') {
      const record = response as Record<string, unknown>;
      for (const key of ['data', 'Data', 'result', 'Result', 'items', 'Items']) {
        const nested = record[key];
        if (Array.isArray(nested)) {
          return nested as T[];
        }
      }
    }
    return [];
  }
}
