import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import { AvailableStockItem } from './available-stocks.models';

interface RawAvailableStockItem {
  productId?: number | string | null;
  ProductId?: number | string | null;
  productName?: string | null;
  ProductName?: string | null;
  availableQty?: number | string | null;
  AvailableQty?: number | string | null;
  totalQty?: number | string | null;
  TotalQty?: number | string | null;
  price?: number | string | null;
  Price?: number | string | null;
  total?: number | string | null;
  Total?: number | string | null;
  unit?: string | number | null;
  Unit?: string | number | null;
  unitType?: string | null;
  UnitType?: string | null;
}

@Component({
  selector: 'app-available-stocks',
  imports: [CurrencyPipe, DecimalPipe, MatTableModule],
  templateUrl: './available-stocks.html',
  styleUrl: './available-stocks.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailableStocks implements OnInit, OnDestroy {
  private readonly router = inject(Router, { optional: true });
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];

  protected readonly displayedColumns: readonly string[] = [
    'productName',
    'availableQty',
    'totalQty',
    'price',
    'total',
  ];

  protected readonly tenantId = signal<string | null>(null);
  protected readonly stocks = signal<AvailableStockItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly filteredStocks = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.stocks();
    if (!query) {
      return list;
    }
    return list.filter((item) => item.productName.toLowerCase().includes(query));
  });

  protected readonly totalStockValue = computed(() =>
    this.filteredStocks().reduce((sum, item) => sum + item.total, 0),
  );

  protected readonly totalItems = computed(() => this.filteredStocks().length);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / this.pageSize())),
  );

  protected readonly safePageIndex = computed(() =>
    Math.min(this.pageIndex(), Math.max(0, this.totalPages() - 1)),
  );

  protected readonly paginatedStocks = computed(() => {
    const start = this.safePageIndex() * this.pageSize();
    return this.filteredStocks().slice(start, start + this.pageSize());
  });

  protected readonly rangeLabel = computed(() => {
    const total = this.totalItems();
    if (total === 0) {
      return '0 of 0';
    }
    const start = this.safePageIndex() * this.pageSize() + 1;
    const end = Math.min(total, (this.safePageIndex() + 1) * this.pageSize());
    return `${start}–${end} of ${total}`;
  });

  ngOnInit(): void {
    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadAvailableStocks(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadAvailableStocks(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .list(`StockTransaction/${tenantIdValue}/GetAvailableStock`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.loadError.set(
              this.readResponseMessage(response) || 'Unable to load available stocks.',
            );
            return;
          }
          const rows = this.unwrapList<RawAvailableStockItem>(response).map((item) =>
            this.normalizeStockItem(item),
          );
          this.stocks.set(rows);
          this.pageIndex.set(0);
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router?.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.extractErrorMessage(err, 'Unable to load available stocks.'),
          );
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.pageIndex.set(0);
  }

  protected onPageSizeChange(event: Event): void {
    const nextSize = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(nextSize) && nextSize > 0) {
      this.pageSize.set(nextSize);
      this.pageIndex.set(0);
    }
  }

  protected goToFirstPage(): void {
    this.pageIndex.set(0);
  }

  protected goToPreviousPage(): void {
    this.pageIndex.update((index) => Math.max(0, index - 1));
  }

  protected goToNextPage(): void {
    this.pageIndex.update((index) => Math.min(this.totalPages() - 1, index + 1));
  }

  protected goToLastPage(): void {
    this.pageIndex.set(Math.max(0, this.totalPages() - 1));
  }

  private normalizeStockItem(item: RawAvailableStockItem): AvailableStockItem {
    return {
      productId: this.toNumber(item.productId ?? item.ProductId),
      productName: String(item.productName ?? item.ProductName ?? '').trim() || '—',
      availableQty: this.toNumber(item.availableQty ?? item.AvailableQty),
      totalQty: this.toNumber(item.totalQty ?? item.TotalQty),
      price: this.toNumber(item.price ?? item.Price),
      total: this.toNumber(item.total ?? item.Total),
      unit: String(item.unit ?? item.Unit ?? '').trim(),
      unitType: String(item.unitType ?? item.UnitType ?? '').trim(),
    };
  }

  private toNumber(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private resolveTenantId(): string | null {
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

  private extractErrorMessage(err: unknown, fallback: string): string {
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

  private isFailureResponse(response: unknown): boolean {
    return (
      typeof response === 'object' &&
      response !== null &&
      'success' in response &&
      (response as { success?: unknown }).success === false
    );
  }

  private readResponseMessage(response: unknown): string | null {
    if (typeof response === 'object' && response !== null && 'message' in response) {
      const msg = (response as { message?: unknown }).message;
      return typeof msg === 'string' && msg.trim().length > 0 ? msg : null;
    }
    return null;
  }
}
