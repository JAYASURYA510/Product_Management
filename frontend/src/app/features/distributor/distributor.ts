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
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  DistributorDetail,
  DistributorListItem,
  DistributorTypeFilter,
  RecordStatusFilter,
} from './distributor.models';

interface ViewModalState {
  title: string;
  isActive: boolean;
  fields: ReadonlyArray<{ label: string; value: string }>;
}

interface DeleteModalState {
  id: string;
  label: string;
}

const TYPE_FILTER_OPTIONS: ReadonlyArray<{ id: DistributorTypeFilter; label: string }> = [
  { id: 'ALL', label: 'All Types' },
  { id: 'SUPPLIER', label: 'Supplier' },
  { id: 'CUSTOMER', label: 'Customer' },
  { id: 'BOTH', label: 'Both' },
];

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ id: RecordStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
];

@Component({
  selector: 'app-distributor',
  imports: [
    FormsModule,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    NgSelectComponent,
  ],
  templateUrl: './distributor.html',
  styleUrl: './distributor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class Distributor implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly typeFilterOptions = TYPE_FILTER_OPTIONS;
  protected readonly statusOptions = STATUS_FILTER_OPTIONS;
  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];

  protected readonly displayedColumns: readonly string[] = [
    'name',
    'mobile',
    'email',
    'location',
    'type',
    'status',
    'actions',
  ];

  protected readonly tenantId = signal<string | null>(null);
  protected readonly distributors = signal<DistributorListItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly searchQuery = signal('');
  protected readonly typeFilter = signal<DistributorTypeFilter>('ALL');
  protected readonly statusFilter = signal<RecordStatusFilter>('all');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly viewingModal = signal<ViewModalState | null>(null);
  protected readonly isViewLoading = signal(false);
  protected readonly viewError = signal<string | null>(null);

  protected readonly deletingModal = signal<DeleteModalState | null>(null);
  protected readonly isDeleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected readonly filteredDistributors = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const type = this.typeFilter();
    const status = this.statusFilter();

    return this.distributors().filter((item) => {
      if (status === 'active' && !item.isActive) {
        return false;
      }
      if (status === 'inactive' && item.isActive) {
        return false;
      }
      const normalizedType = String(item.distributorType ?? '').toUpperCase();
      if (type !== 'ALL' && normalizedType !== type) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.distributorName.toLowerCase().includes(query) ||
        item.mobileNumber.toLowerCase().includes(query) ||
        (item.email ?? '').toLowerCase().includes(query) ||
        (item.city ?? '').toLowerCase().includes(query) ||
        (item.state ?? '').toLowerCase().includes(query) ||
        normalizedType.toLowerCase().includes(query)
      );
    });
  });

  protected readonly totalItems = computed(() => this.filteredDistributors().length);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / this.pageSize())),
  );

  protected readonly safePageIndex = computed(() =>
    Math.min(this.pageIndex(), Math.max(0, this.totalPages() - 1)),
  );

  protected readonly paginatedDistributors = computed(() => {
    const start = this.safePageIndex() * this.pageSize();
    return this.filteredDistributors().slice(start, start + this.pageSize());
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
    const navNotice =
      typeof history !== 'undefined' && typeof history.state?.notice === 'string'
        ? history.state.notice
        : null;
    if (navNotice) {
      this.actionNotice.set(navNotice);
    }

    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadDistributors(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadDistributors(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .list(`Distributor/${tenantIdValue}/GetAllDistributors`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.loadError.set(
              this.readResponseMessage(response) || 'Unable to load distributors.',
            );
            return;
          }
          const rows = this.unwrapList<DistributorListItem>(response).map((item) =>
            this.normalizeListItem(item),
          );
          this.distributors.set(rows);
          this.pageIndex.set(0);
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.extractErrorMessage(err, 'Unable to load distributors.'),
          );
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.pageIndex.set(0);
  }

  protected onTypeFilterChange(value: DistributorTypeFilter | null): void {
    this.typeFilter.set(value ?? 'ALL');
    this.pageIndex.set(0);
  }

  protected onStatusFilterChange(value: RecordStatusFilter | null): void {
    this.statusFilter.set(value ?? 'all');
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

  protected openViewModal(row: DistributorListItem): void {
    const currentTenantId = this.tenantId();
    if (!currentTenantId) {
      this.actionNotice.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.viewError.set(null);
    this.isViewLoading.set(true);
    this.viewingModal.set({
      title: row.distributorName,
      isActive: row.isActive,
      fields: [],
    });

    this.apiService
      .getById<unknown>(`Distributor/${currentTenantId}/GetDistributorById/${row.distributorId}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isViewLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.viewError.set(
              this.readResponseMessage(response) || 'Unable to load distributor details.',
            );
            return;
          }
          const detail = this.unwrapItem<DistributorDetail>(response);
          if (!detail) {
            this.viewError.set('Distributor details were not found.');
            return;
          }
          this.viewingModal.set({
            title: detail.distributorName,
            isActive: Boolean(detail.isActive),
            fields: [
              { label: 'Distributor Name', value: detail.distributorName || '—' },
              { label: 'Distributor Type', value: this.formatTypeLabel(detail.distributorType) },
              { label: 'Mobile Number', value: detail.mobileNumber || '—' },
              { label: 'E-mail', value: detail.email || '—' },
              { label: 'Address', value: detail.address || '—' },
              { label: 'City', value: detail.city || '—' },
              { label: 'State', value: detail.state || '—' },
              { label: 'Pincode', value: detail.pincode || '—' },
            ],
          });
        },
        error: (err: unknown) => {
          this.isViewLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.closeViewModal();
            void this.router.navigate(['/login']);
            return;
          }
          this.viewError.set(
            this.extractErrorMessage(err, 'Unable to load distributor details.'),
          );
        },
      });
  }

  protected closeViewModal(): void {
    this.viewingModal.set(null);
    this.viewError.set(null);
  }

  protected openDeleteModal(row: DistributorListItem): void {
    this.deleteError.set(null);
    this.deletingModal.set({
      id: row.distributorId,
      label: row.distributorName,
    });
  }

  protected closeDeleteModal(): void {
    if (this.isDeleting()) {
      return;
    }
    this.deletingModal.set(null);
    this.deleteError.set(null);
  }

  protected confirmDelete(): void {
    const modal = this.deletingModal();
    const currentTenantId = this.tenantId();
    if (!modal || !currentTenantId || this.isDeleting()) {
      return;
    }

    const userId = this.getCurrentUserId();
    this.isDeleting.set(true);
    this.deleteError.set(null);

    this.apiService
      .delete(`Distributor/${currentTenantId}/DeactivateDistributor/${modal.id}/${userId}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isDeleting.set(false);
          if (this.isFailureResponse(response)) {
            this.deleteError.set(
              this.readResponseMessage(response) || 'Failed to deactivate distributor.',
            );
            return;
          }
          this.deletingModal.set(null);
          this.actionNotice.set(
            this.readResponseMessage(response) ||
              `Distributor "${modal.label}" deactivated successfully.`,
          );
          this.loadDistributors(currentTenantId);
        },
        error: (err: unknown) => {
          this.isDeleting.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.closeDeleteModal();
            void this.router.navigate(['/login']);
            return;
          }
          this.deleteError.set(
            this.extractErrorMessage(err, 'Unable to deactivate distributor.'),
          );
        },
      });
  }

  protected dismissNotice(): void {
    this.actionNotice.set(null);
  }

  protected onEscape(): void {
    if (this.deletingModal()) {
      this.closeDeleteModal();
      return;
    }
    if (this.viewingModal()) {
      this.closeViewModal();
    }
  }

  protected formatTypeLabel(type: string | null | undefined): string {
    const normalized = String(type ?? '').trim().toUpperCase();
    switch (normalized) {
      case 'SUPPLIER':
        return 'Supplier';
      case 'CUSTOMER':
        return 'Customer';
      case 'BOTH':
        return 'Both';
      default:
        return normalized || '—';
    }
  }

  protected formatLocation(row: DistributorListItem): string {
    const parts = [row.city, row.state]
      .map((part) => (part ?? '').trim())
      .filter((part) => part.length > 0);
    return parts.length > 0 ? parts.join(', ') : '—';
  }

  private normalizeListItem(item: DistributorListItem): DistributorListItem {
    return {
      ...item,
      distributorType: String(item.distributorType ?? '').trim().toUpperCase(),
    };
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

  private getCurrentUserId(): number {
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
    return Number.isInteger(numericId) && numericId > 0 ? numericId : 0;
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
    if (response && typeof response === 'object' && 'data' in response) {
      const data = (response as { data?: unknown }).data;
      return Array.isArray(data) ? (data as T[]) : [];
    }
    return [];
  }

  private unwrapItem<T>(response: unknown): T | null {
    if (!response || typeof response !== 'object') {
      return null;
    }
    if ('data' in response) {
      const data = (response as { data?: unknown }).data;
      if (Array.isArray(data)) {
        return (data[0] as T) ?? null;
      }
      return (data as T) ?? null;
    }
    return response as T;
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
