import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  CompanyDetailsRecord,
  CreateCompanyDetailsPayload,
  UpdateCompanyDetailsPayload,
} from './company.models';

@Component({
  selector: 'app-company',
  imports: [ReactiveFormsModule],
  templateUrl: './company.html',
  styleUrl: './company.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Company implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly tenantId = signal<string | null>(null);
  protected readonly existingCompanyId = signal<number | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly companyForm = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(150)]],
    phoneNo: ['', [Validators.maxLength(20)]],
    email: ['', [Validators.email, Validators.maxLength(256)]],
    addressLine1: ['', [Validators.maxLength(255)]],
    addressLine2: ['', [Validators.maxLength(255)]],
    city: ['', [Validators.maxLength(100)]],
    state: ['', [Validators.maxLength(100)]],
  });

  ngOnInit(): void {
    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadCompanyDetails(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadCompanyDetails(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoading.set(true);
    this.loadError.set(null);
    this.formError.set(null);

    this.apiService
      .list(`CompanyDetails/${tenantIdValue}/GetCompanies`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          const list = this.unwrapList<CompanyDetailsRecord>(response);
          const existing = list[0] ?? null;

          if (existing && existing.id) {
            this.existingCompanyId.set(existing.id);
            this.patchForm(existing);
          } else {
            this.existingCompanyId.set(null);
            this.companyForm.reset({
              companyName: '',
              phoneNo: '',
              email: '',
              addressLine1: '',
              addressLine2: '',
              city: '',
              state: '',
            });
          }
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.extractErrorMessage(err, 'Unable to load company details.'),
          );
        },
      });
  }

  protected onSubmit(): void {
    this.formError.set(null);
    this.actionNotice.set(null);

    if (this.companyForm.invalid || this.isSaving() || this.isLoading()) {
      this.companyForm.markAllAsTouched();
      return;
    }

    const currentTenantId = this.tenantId();
    if (!currentTenantId) {
      this.formError.set('Tenant ID not found. Please log in again.');
      return;
    }

    const raw = this.companyForm.getRawValue();
    const baseFields = {
      companyName: raw.companyName.trim(),
      phoneNo: this.emptyToNull(raw.phoneNo),
      email: this.emptyToNull(raw.email),
      addressLine1: this.emptyToNull(raw.addressLine1),
      addressLine2: this.emptyToNull(raw.addressLine2),
      city: this.emptyToNull(raw.city),
      state: this.emptyToNull(raw.state),
    };

    const currentUserId = this.getCurrentUserId();
    const companyId = this.existingCompanyId();
    this.isSaving.set(true);

    if (companyId !== null) {
      const updatePayload: UpdateCompanyDetailsPayload = {
        ...baseFields,
        updatedBy: currentUserId,
      };

      this.apiService
        .update(`CompanyDetails/${currentTenantId}/UpdateCompany/${companyId}`, updatePayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: unknown) => {
            this.isSaving.set(false);
            if (this.isFailureResponse(response)) {
              this.formError.set(this.readResponseMessage(response) || 'Failed to update company details.');
              return;
            }
            const updated = this.unwrapItem<CompanyDetailsRecord>(response);
            if (updated) {
              this.existingCompanyId.set(updated.id ?? companyId);
              this.patchForm(updated);
            }
            this.actionNotice.set('Company details updated successfully.');
          },
          error: (err: unknown) => {
            this.isSaving.set(false);
            this.handleSaveError(err, 'Unable to update company details.');
          },
        });
    } else {
      const createPayload: CreateCompanyDetailsPayload = {
        ...baseFields,
        createdBy: currentUserId,
      };

      this.apiService
        .create(`CompanyDetails/${currentTenantId}/SaveCompany`, createPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: unknown) => {
            this.isSaving.set(false);
            if (this.isFailureResponse(response)) {
              this.formError.set(this.readResponseMessage(response) || 'Failed to save company details.');
              return;
            }
            const created = this.unwrapItem<CompanyDetailsRecord>(response);
            if (created) {
              this.existingCompanyId.set(created.id);
              this.patchForm(created);
            }
            this.actionNotice.set('Company details saved successfully.');
          },
          error: (err: unknown) => {
            this.isSaving.set(false);
            this.handleSaveError(err, 'Unable to save company details.');
          },
        });
    }
  }

  protected dismissNotice(): void {
    this.actionNotice.set(null);
  }

  protected hasError(
    controlName: keyof Company['companyForm']['controls'],
    errorCode?: string,
  ): boolean {
    const control = this.companyForm.controls[controlName];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  private patchForm(company: CompanyDetailsRecord): void {
    this.companyForm.reset({
      companyName: company.companyName ?? '',
      phoneNo: company.phoneNo ?? '',
      email: company.email ?? '',
      addressLine1: company.addressLine1 ?? '',
      addressLine2: company.addressLine2 ?? '',
      city: company.city ?? '',
      state: company.state ?? '',
    });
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

  private getCurrentUserId(): number | null {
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

  private handleSaveError(err: unknown, fallback: string): void {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      void this.router.navigate(['/login']);
      return;
    }
    this.formError.set(this.extractErrorMessage(err, fallback));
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

  private emptyToNull(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}
