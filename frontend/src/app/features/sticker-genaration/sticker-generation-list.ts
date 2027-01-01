import { DatePipe } from '@angular/common';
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
import { Router, RouterLink } from '@angular/router';
import { Subject, catchError, of, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import { StickerGenerationResponse } from './sticker-genaration.models';

@Component({
  selector: 'app-sticker-generation-list',
  imports: [DatePipe, RouterLink, MatTableModule],
  templateUrl: './sticker-generation-list.html',
  styleUrl: './sticker-generation-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StickerGenerationList implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];
  protected readonly displayedColumns: readonly string[] = [
    'fromDistributorName',
    'toDistributorName',
    'stickerCount',
    'courierServiceName',
    'generationDate',
    'createdDate',
    'status',
  ];

  protected readonly tenantId = signal<string | null>(null);
  protected readonly records = signal<StickerGenerationResponse[]>([]);
  protected readonly distributorNamesById = signal<Record<string, string>>({});
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly resolvedRecords = computed<StickerGenerationResponse[]>(() => {
    const nameMap = this.distributorNamesById();
    return this.records().map((item) => {
      const fromName =
        item.fromDistributorName || nameMap[item.fromDistributorId.toLowerCase()] || null;
      const toName =
        item.toDistributorName || nameMap[item.toDistributorId.toLowerCase()] || null;
      if (fromName === item.fromDistributorName && toName === item.toDistributorName) {
        return item;
      }
      return {
        ...item,
        fromDistributorName: fromName,
        toDistributorName: toName,
      };
    });
  });

  protected readonly filteredRecords = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) {
      return this.resolvedRecords();
    }

    return this.resolvedRecords().filter((item) => {
      return (
        (item.fromDistributorName ?? '').toLowerCase().includes(query) ||
        (item.toDistributorName ?? '').toLowerCase().includes(query) ||
        (item.courierServiceName ?? '').toLowerCase().includes(query) ||
        String(item.stickerCount ?? '').includes(query)
      );
    });
  });

  protected readonly totalItems = computed(() => this.filteredRecords().length);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / this.pageSize())),
  );

  protected readonly safePageIndex = computed(() =>
    Math.min(this.pageIndex(), Math.max(0, this.totalPages() - 1)),
  );

  protected readonly paginatedRecords = computed(() => {
    const start = this.safePageIndex() * this.pageSize();
    return this.filteredRecords().slice(start, start + this.pageSize());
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

    this.loadStickerGenerations(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadStickerGenerations(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .list(`StickerGeneration/${tenantIdValue}/GetStickerGeneration`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.loadError.set(
              this.readResponseMessage(response) || 'Unable to load sticker generation records.',
            );
            return;
          }

          const rows = this.unwrapList<Record<string, unknown>>(response).map((item) =>
            this.normalizeRecord(item),
          );
          this.records.set(rows);
          this.pageIndex.set(0);

          const needsDistributorLookup = rows.some(
            (row) =>
              (!row.fromDistributorName && row.fromDistributorId.length > 0) ||
              (!row.toDistributorName && row.toDistributorId.length > 0),
          );
          if (needsDistributorLookup) {
            this.loadDistributorNames(tenantIdValue);
          }
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.extractErrorMessage(err, 'Unable to load sticker generation records.'),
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

  private loadDistributorNames(tenantIdValue: string): void {
    this.apiService
      .list(`Distributor/${tenantIdValue}/GetAllDistributors`)
      .pipe(
        catchError(() => of([])),
        takeUntil(this.destroy$),
      )
      .subscribe((response: unknown) => {
        const list = this.unwrapList<Record<string, unknown>>(response);
        if (list.length === 0) {
          return;
        }
        const map: Record<string, string> = {};
        for (const item of list) {
          const id = String(
            item['distributorId'] ?? item['DistributorId'] ?? item['id'] ?? item['Id'] ?? '',
          )
            .trim()
            .toLowerCase();
          const name = String(
            item['distributorName'] ??
              item['DistributorName'] ??
              item['name'] ??
              item['Name'] ??
              '',
          ).trim();
          if (id && name) {
            map[id] = name;
          }
        }
        if (Object.keys(map).length > 0) {
          this.distributorNamesById.set(map);
        }
      });
  }

  private normalizeRecord(raw: Record<string, unknown>): StickerGenerationResponse {
    const strOrNull = (obj: Record<string, unknown>, keys: readonly string[]): string | null => {
      for (const key of keys) {
        const val = obj[key];
        if (typeof val === 'string' && val.trim().length > 0) {
          return val.trim();
        }
      }
      return null;
    };

    const nestedObj = (keys: readonly string[]): Record<string, unknown> | null => {
      for (const key of keys) {
        const val = raw[key];
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          return val as Record<string, unknown>;
        }
      }
      return null;
    };

    const fromObj = nestedObj([
      'fromDistributor',
      'FromDistributor',
      'fromCompany',
      'FromCompany',
    ]);
    const toObj = nestedObj(['toDistributor', 'ToDistributor', 'toCompany', 'ToCompany']);

    const fromDistributorId =
      strOrNull(raw, ['fromDistributorId', 'FromDistributorId']) ??
      (fromObj ? strOrNull(fromObj, ['distributorId', 'DistributorId', 'id', 'Id']) : null) ??
      '';
    const toDistributorId =
      strOrNull(raw, ['toDistributorId', 'ToDistributorId']) ??
      (toObj ? strOrNull(toObj, ['distributorId', 'DistributorId', 'id', 'Id']) : null) ??
      '';

    const fromDistributorName =
      strOrNull(raw, ['fromDistributorName', 'FromDistributorName', 'fromCompanyName', 'FromCompanyName']) ??
      (fromObj
        ? strOrNull(fromObj, ['distributorName', 'DistributorName', 'name', 'Name'])
        : null);
    const toDistributorName =
      strOrNull(raw, ['toDistributorName', 'ToDistributorName', 'toCompanyName', 'ToCompanyName']) ??
      (toObj
        ? strOrNull(toObj, ['distributorName', 'DistributorName', 'name', 'Name'])
        : null);

    const isActiveVal = raw['isActive'] ?? raw['IsActive'];
    const rawCount = raw['stickerCount'] ?? raw['StickerCount'];
    const count = Number(rawCount);

    return {
      stickerGenerationId: String(
        raw['stickerGenerationId'] ?? raw['StickerGenerationId'] ?? raw['id'] ?? raw['Id'] ?? '',
      ).trim(),
      fromDistributorId,
      fromDistributorName,
      toDistributorId,
      toDistributorName,
      stickerCount: Number.isFinite(count) ? count : 0,
      generationDate: String(
        raw['generationDate'] ?? raw['GenerationDate'] ?? '',
      ).trim(),
      isActive: isActiveVal === undefined ? true : Boolean(isActiveVal),
      createdDate: strOrNull(raw, ['createdDate', 'CreatedDate']),
      courierServiceName: strOrNull(raw, ['courierServiceName', 'CourierServiceName']),
    };
  }

  private unwrapList<T>(response: unknown): T[] {
    if (Array.isArray(response)) {
      return response as T[];
    }
    if (response && typeof response === 'object') {
      const obj = response as Record<string, unknown>;
      for (const key of ['data', 'Data', 'result', 'Result', 'items', 'Items']) {
        const nested = obj[key];
        if (Array.isArray(nested)) {
          return nested as T[];
        }
      }
    }
    return [];
  }

  private isFailureResponse(response: unknown): boolean {
    if (response && typeof response === 'object' && !Array.isArray(response)) {
      const obj = response as Record<string, unknown>;
      return obj['success'] === false || obj['Success'] === false;
    }
    return false;
  }

  private readResponseMessage(response: unknown): string | null {
    if (response && typeof response === 'object' && !Array.isArray(response)) {
      const obj = response as Record<string, unknown>;
      const msg = obj['message'] ?? obj['Message'];
      return typeof msg === 'string' && msg.trim().length > 0 ? msg.trim() : null;
    }
    return null;
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const serverMsg = this.readResponseMessage(err.error);
      if (serverMsg) {
        return serverMsg;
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
      if (typeof err.error === 'string' && err.error.trim().length > 0) {
        return err.error.trim();
      }
      if (err.message) {
        return err.message;
      }
    }
    return fallback;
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
}
