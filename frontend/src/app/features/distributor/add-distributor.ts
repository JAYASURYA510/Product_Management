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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  CreateDistributorPayload,
  DistributorDetail,
  DistributorType,
  UpdateDistributorPayload,
} from './distributor.models';

const DISTRIBUTOR_TYPE_OPTIONS: ReadonlyArray<{ value: DistributorType; label: string }> = [
  { value: 'SUPPLIER', label: 'Supplier' },
  { value: 'CUSTOMER', label: 'Customer' },
  { value: 'BOTH', label: 'Both' },
];

const ACTIVE_FIELD_OPTIONS: ReadonlyArray<{ value: boolean; label: string }> = [
  { value: true, label: 'Active' },
  { value: false, label: 'Inactive' },
];

const MOBILE_PATTERN = /^[0-9+\-\s()]{7,15}$/;

@Component({
  selector: 'app-add-distributor',
  imports: [ReactiveFormsModule, RouterLink, NgSelectComponent],
  templateUrl: './add-distributor.html',
  styleUrl: './add-distributor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddDistributor implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly typeOptions = DISTRIBUTOR_TYPE_OPTIONS;
  protected readonly activeFieldOptions = ACTIVE_FIELD_OPTIONS;

  protected readonly tenantId = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly isEditMode = computed(() => this.editingId() !== null);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly isSaving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly addDistributorForm = this.fb.nonNullable.group({
    distributorName: ['', [Validators.required, Validators.maxLength(150)]],
    mobileNumber: [
      '',
      [Validators.required, Validators.maxLength(15), Validators.pattern(MOBILE_PATTERN)],
    ],
    distributorType: ['SUPPLIER' as DistributorType, [Validators.required]],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    city: ['', [Validators.maxLength(100)]],
    state: ['', [Validators.maxLength(100)]],
    pincode: ['', [Validators.maxLength(10)]],
    address: ['', [Validators.maxLength(500)]],
    isActive: [true],
  });

  ngOnInit(): void {
    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = params.get('id')?.trim() || null;
      this.editingId.set(id);
      this.formError.set(null);
      this.loadError.set(null);

      if (!resolvedTenantId) {
        this.formError.set('Tenant ID not found. Please log in again.');
        return;
      }

      if (id) {
        this.loadDistributorDetails(resolvedTenantId, id);
      } else {
        this.addDistributorForm.reset({
          distributorName: '',
          mobileNumber: '',
          distributorType: 'SUPPLIER',
          email: '',
          city: '',
          state: '',
          pincode: '',
          address: '',
          isActive: true,
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected retryLoad(): void {
    const currentTenantId = this.tenantId();
    const id = this.editingId();
    if (currentTenantId && id) {
      this.loadDistributorDetails(currentTenantId, id);
    }
  }

  protected onSubmit(): void {
    this.formError.set(null);

    if (this.addDistributorForm.invalid || this.isSaving() || this.isLoading()) {
      this.addDistributorForm.markAllAsTouched();
      return;
    }

    const currentTenantId = this.tenantId();
    if (!currentTenantId) {
      this.formError.set('Tenant ID not found. Please log in again.');
      return;
    }

    const raw = this.addDistributorForm.getRawValue();
    const baseFields = {
      distributorName: raw.distributorName.trim(),
      mobileNumber: raw.mobileNumber.trim(),
      email: this.emptyToNull(raw.email),
      address: this.emptyToNull(raw.address),
      city: this.emptyToNull(raw.city),
      state: this.emptyToNull(raw.state),
      pincode: this.emptyToNull(raw.pincode),
      distributorType: this.normalizeType(raw.distributorType),
    };

    const userId = this.getCurrentUserId();
    const editId = this.editingId();
    this.isSaving.set(true);

    if (editId) {
      const payload: UpdateDistributorPayload = {
        ...baseFields,
        isActive: Boolean(raw.isActive),
        updatedBy: userId,
      };

      this.apiService
        .update(`Distributor/${currentTenantId}/UpdateDistributor/${editId}`, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: unknown) => {
            this.isSaving.set(false);
            if (this.isFailureResponse(response)) {
              this.formError.set(
                this.readResponseMessage(response) || 'Failed to update distributor.',
              );
              return;
            }

            const notice =
              this.readResponseMessage(response) ||
              `Distributor "${baseFields.distributorName}" updated successfully.`;

            void this.router.navigate(['/distributor-master'], {
              state: { notice },
            });
          },
          error: (err: unknown) => {
            this.isSaving.set(false);
            if (err instanceof HttpErrorResponse && err.status === 401) {
              void this.router.navigate(['/login']);
              return;
            }
            this.formError.set(
              this.extractErrorMessage(err, 'Unable to update distributor.'),
            );
          },
        });
    } else {
      const payload: CreateDistributorPayload = {
        ...baseFields,
        createdBy: userId,
      };

      this.apiService
        .create(`Distributor/${currentTenantId}/CreateDistributor`, payload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: unknown) => {
            this.isSaving.set(false);
            if (this.isFailureResponse(response)) {
              this.formError.set(
                this.readResponseMessage(response) || 'Failed to create distributor.',
              );
              return;
            }

            const notice =
              this.readResponseMessage(response) ||
              `Distributor "${baseFields.distributorName}" created successfully.`;

            void this.router.navigate(['/distributor-master'], {
              state: { notice },
            });
          },
          error: (err: unknown) => {
            this.isSaving.set(false);
            if (err instanceof HttpErrorResponse && err.status === 401) {
              void this.router.navigate(['/login']);
              return;
            }
            this.formError.set(
              this.extractErrorMessage(err, 'Unable to create distributor.'),
            );
          },
        });
    }
  }

  protected hasError(
    controlName: keyof AddDistributor['addDistributorForm']['controls'],
    errorCode?: string,
  ): boolean {
    const control = this.addDistributorForm.controls[controlName];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  private loadDistributorDetails(tenantIdValue: string, id: string): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .getById<unknown>(`Distributor/${tenantIdValue}/GetDistributorById/${id}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.loadError.set(
              this.readResponseMessage(response) || 'Unable to load distributor details.',
            );
            return;
          }
          const detail = this.unwrapItem<DistributorDetail>(response);
          if (!detail) {
            this.loadError.set('Distributor details were not found.');
            return;
          }
          this.addDistributorForm.reset({
            distributorName: detail.distributorName ?? '',
            mobileNumber: detail.mobileNumber ?? '',
            distributorType: this.normalizeType(detail.distributorType),
            email: detail.email ?? '',
            city: detail.city ?? '',
            state: detail.state ?? '',
            pincode: detail.pincode ?? '',
            address: detail.address ?? '',
            isActive: Boolean(detail.isActive),
          });
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.extractErrorMessage(err, 'Unable to load distributor details.'),
          );
        },
      });
  }

  private normalizeType(value: string | null | undefined): DistributorType {
    const upper = String(value ?? '').trim().toUpperCase();
    if (upper === 'CUSTOMER' || upper === 'BOTH') {
      return upper;
    }
    return 'SUPPLIER';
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

  private emptyToNull(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}
