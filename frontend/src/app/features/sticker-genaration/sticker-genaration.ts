import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { Subject, catchError, finalize, map, of, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  StickerCompanyOption,
  StickerGenerationRequest,
} from './sticker-genaration.models';

@Component({
  selector: 'app-sticker-genaration',
  imports: [NgTemplateOutlet, ReactiveFormsModule, RouterLink, NgSelectComponent],
  templateUrl: './sticker-genaration.html',
  styleUrl: './sticker-genaration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StickerGenaration implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();
  private readonly pendingDetailIds = new Set<string>();

  protected readonly tenantId = signal<string | null>(null);
  protected readonly companies = signal<StickerCompanyOption[]>([]);
  protected readonly companyDetailsById = signal<Record<string, StickerCompanyOption>>({});

  protected readonly fromDistributorId = signal<string | null>(null);
  protected readonly toDistributorId = signal<string | null>(null);
  protected readonly stickerCount = signal<number>(1);
  protected readonly generationDate = signal<string>(this.todayDateInput());
  protected readonly courierServiceName = signal<string>('');

  protected readonly isLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly savingAction = signal<'save' | 'print' | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly saveSuccess = signal<string | null>(null);

  protected readonly stickerForm = this.fb.group({
    fromDistributorId: [null as string | null, [Validators.required]],
    toDistributorId: [null as string | null, [Validators.required]],
    stickerCount: [
      1 as number | string,
      [Validators.required, Validators.pattern(/^\d+$/), Validators.min(1), Validators.max(100)],
    ],
    generationDate: [this.todayDateInput(), [Validators.required]],
    courierServiceName: ['', [Validators.maxLength(100)]],
  });

  protected readonly fromCompany = computed(() =>
    this.resolveSelectedCompany(this.fromDistributorId()),
  );

  protected readonly toCompany = computed(() =>
    this.resolveSelectedCompany(this.toDistributorId()),
  );

  protected readonly fromCompanies = computed(() => {
    const selectedTo = this.toDistributorId();
    return selectedTo
      ? this.companies().filter((item) => item.distributorId !== selectedTo)
      : this.companies();
  });

  protected readonly toCompanies = computed(() => {
    const selectedFrom = this.fromDistributorId();
    return selectedFrom
      ? this.companies().filter((item) => item.distributorId !== selectedFrom)
      : this.companies();
  });

  protected readonly stickerIndices = computed(() => {
    if (!this.fromCompany() || !this.toCompany()) {
      return [];
    }
    const rawCount = Math.floor(Number(this.stickerCount()));
    if (!Number.isFinite(rawCount) || rawCount < 1) {
      return [];
    }
    const clampedCount = Math.min(100, rawCount);
    return Array.from({ length: clampedCount }, (_, index) => index + 1);
  });

  protected readonly stickerPages = computed<number[][]>(() => {
    const indices = this.stickerIndices();
    const list = indices.length > 0 ? indices : [1];
    const pages: number[][] = [];
    for (let i = 0; i < list.length; i += 4) {
      pages.push(list.slice(i, i + 4));
    }
    return pages;
  });

  protected readonly canPrint = computed(() => {
    const count = Math.floor(Number(this.stickerCount()));
    const hasDate = this.generationDate().trim().length > 0;
    return (
      Boolean(this.fromCompany()) &&
      Boolean(this.toCompany()) &&
      Number.isFinite(count) &&
      count >= 1 &&
      count <= 100 &&
      hasDate
    );
  });

  ngOnInit(): void {
    this.stickerForm.controls.fromDistributorId.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((id) => {
        const normalized = id ? String(id).trim() : null;
        this.fromDistributorId.set(normalized);
        if (normalized && this.toDistributorId() === normalized) {
          this.stickerForm.controls.toDistributorId.setValue(null);
        }
        if (normalized) {
          this.ensureCompanyDetails(normalized);
        }
      });

    this.stickerForm.controls.toDistributorId.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((id) => {
        const normalized = id ? String(id).trim() : null;
        if (normalized && this.fromDistributorId() === normalized) {
          this.stickerForm.controls.toDistributorId.setValue(null, { emitEvent: false });
          this.toDistributorId.set(null);
          return;
        }
        this.toDistributorId.set(normalized);
        if (normalized) {
          this.ensureCompanyDetails(normalized);
        }
      });

    this.stickerForm.controls.stickerCount.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((count) => {
        const sanitized = String(count ?? '').replace(/[^0-9]/g, '');
        const parsed = sanitized ? Number(sanitized) : 0;
        this.stickerCount.set(Number.isFinite(parsed) ? parsed : 0);
      });

    this.stickerForm.controls.generationDate.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => {
        this.generationDate.set(value || this.todayDateInput());
      });

    this.stickerForm.controls.courierServiceName.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => {
        this.courierServiceName.set(String(value ?? ''));
      });

    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadActiveCompanies(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadActiveCompanies(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .list(`Distributor/${tenantIdValue}/GetActiveDistributors`)
      .pipe(
        map((response) => ({
          failed: this.isFailureResponse(response),
          message: this.readResponseMessage(response),
          list: this.mapCompanies(response, false),
        })),
        switchMap((result) => {
          if (result.list.length > 0) {
            return of(result);
          }
          return this.apiService
            .list(`Distributor/${tenantIdValue}/GetAllDistributors`)
            .pipe(
              map((allResponse) => ({
                failed: this.isFailureResponse(allResponse),
                message: this.readResponseMessage(allResponse),
                list: this.mapCompanies(allResponse, true),
              })),
            );
        }),
        catchError((err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            throw err;
          }
          return this.apiService
            .list(`Distributor/${tenantIdValue}/GetAllDistributors`)
            .pipe(
              map((allResponse) => ({
                failed: this.isFailureResponse(allResponse),
                message: this.readResponseMessage(allResponse),
                list: this.mapCompanies(allResponse, true),
              })),
            );
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (result) => {
          this.isLoading.set(false);
          if (result.failed && result.list.length === 0) {
            this.loadError.set(result.message || 'Unable to load active companies.');
            return;
          }

          this.companies.set(result.list);
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(this.extractErrorMessage(err, 'Unable to load active companies.'));
        },
      });
  }

  private mapCompanies(response: unknown, onlyActiveFlag: boolean): StickerCompanyOption[] {
    return this.unwrapList<Record<string, unknown>>(response)
      .map((item) => this.normalizeCompany(item))
      .filter(
        (item) =>
          item.distributorId.length > 0 &&
          item.distributorName.length > 0 &&
          (!onlyActiveFlag || item.isActive),
      );
  }

  protected onSaveStickers(): void {
    this.submitStickerGeneration(false);
  }

  protected onPrintStickers(): void {
    this.submitStickerGeneration(true);
  }

  private submitStickerGeneration(shouldPrint: boolean): void {
    if (this.isSaving()) {
      return;
    }

    this.formError.set(null);
    this.saveSuccess.set(null);

    if (this.stickerForm.invalid || !this.canPrint()) {
      this.stickerForm.markAllAsTouched();
      return;
    }

    const tenantIdValue = this.tenantId();
    if (!tenantIdValue) {
      this.formError.set('Tenant ID not found. Please log in again.');
      return;
    }

    const payload = this.buildStickerRequest();
    if (!payload) {
      this.formError.set('Unable to prepare sticker generation request.');
      return;
    }

    this.isSaving.set(true);
    this.savingAction.set(shouldPrint ? 'print' : 'save');

    this.apiService
      .create(`StickerGeneration/${tenantIdValue}/SaveStickerGeneration`, payload)
      .pipe(
        finalize(() => {
          this.isSaving.set(false);
          this.savingAction.set(null);
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: unknown) => {
          if (this.isFailureResponse(response)) {
            this.formError.set(
              this.readResponseMessage(response) || 'Unable to save sticker generation record.',
            );
            return;
          }

          this.saveSuccess.set(
            this.readResponseMessage(response) || 'Stickers generated successfully.',
          );

          if (shouldPrint) {
            this.triggerPrint();
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.formError.set(
            this.extractErrorMessage(err, 'Unable to save sticker generation record.'),
          );
        },
      });
  }

  private triggerPrint(): void {
    this.cdr.detectChanges();

    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      const previousTitle = typeof document !== 'undefined' ? document.title : '';
      const now = new Date();
      const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const timeStamp = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
      if (typeof document !== 'undefined') {
        document.title = `Sticker-generation-${dateStamp}_${timeStamp}`;
        const restoreTitle = () => {
          document.title = previousTitle;
          window.removeEventListener('afterprint', restoreTitle);
        };
        window.addEventListener('afterprint', restoreTitle);
      }
      window.print();
      if (typeof document !== 'undefined') {
        setTimeout(() => {
          document.title = previousTitle;
        }, 500);
      }
    }
  }

  protected resetForm(): void {
    this.formError.set(null);
    this.saveSuccess.set(null);
    const today = this.todayDateInput();
    this.stickerForm.reset({
      fromDistributorId: null,
      toDistributorId: null,
      stickerCount: 1,
      generationDate: today,
      courierServiceName: '',
    });
    this.fromDistributorId.set(null);
    this.toDistributorId.set(null);
    this.stickerCount.set(1);
    this.generationDate.set(today);
    this.courierServiceName.set('');
  }

  protected buildStickerRequest(): StickerGenerationRequest | null {
    if (this.stickerForm.invalid) {
      return null;
    }
    const raw = this.stickerForm.getRawValue();
    const fromId = String(raw.fromDistributorId ?? '').trim();
    const toId = String(raw.toDistributorId ?? '').trim();
    if (!fromId || !toId) {
      return null;
    }
    const courier = String(raw.courierServiceName ?? '').trim();
    return {
      fromDistributorId: fromId,
      toDistributorId: toId,
      stickerCount: Math.max(1, Math.floor(Number(raw.stickerCount ?? 1))),
      generationDate: raw.generationDate ? new Date(raw.generationDate).toISOString() : null,
      createdBy: this.getCurrentUserId() ?? 0,
      courierServiceName: courier.length > 0 ? courier : null,
    };
  }

  protected onStickerCountKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const allowedNavKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End',
    ];
    if (allowedNavKeys.includes(event.key)) {
      return;
    }
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  protected onStickerCountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/[^0-9]/g, '');
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
    }
    this.stickerForm.controls.stickerCount.setValue(digitsOnly);
  }

  protected hasError(
    controlName:
      | 'fromDistributorId'
      | 'toDistributorId'
      | 'stickerCount'
      | 'generationDate'
      | 'courierServiceName',
    errorCode?: string,
  ): boolean {
    const control = this.stickerForm.controls[controlName];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  protected formatAddressLines(company: StickerCompanyOption | null): string[] {
    if (!company) {
      return [];
    }
    const lines: string[] = [];
    if (company.address) {
      lines.push(company.address);
    }
    const cityState = [company.city, company.state]
      .filter((part): part is string => Boolean(part && part.trim().length > 0))
      .join(', ');
    const cityStatePin = company.pincode
      ? cityState
        ? `${cityState} - ${company.pincode}`
        : company.pincode
      : cityState;
    if (cityStatePin) {
      lines.push(cityStatePin);
    }
    return lines.length > 0 ? lines : ['Address not available'];
  }

  protected formatContact(company: StickerCompanyOption | null): string {
    if (!company) {
      return '—';
    }
    const mobile = company.mobileNumber?.trim();
    return mobile && mobile.length > 0 ? mobile : '—';
  }

  private resolveSelectedCompany(id: string | null): StickerCompanyOption | null {
    if (!id) {
      return null;
    }
    const detail = this.companyDetailsById()[id];
    const base = this.companies().find((item) => item.distributorId === id) ?? null;
    if (!base && !detail) {
      return null;
    }
    return {
      distributorId: detail?.distributorId ?? base?.distributorId ?? id,
      distributorName: detail?.distributorName || base?.distributorName || '',
      displayLabel: detail?.displayLabel || base?.displayLabel || '',
      mobileNumber: detail?.mobileNumber || base?.mobileNumber || '',
      email: detail?.email ?? base?.email ?? null,
      address: detail?.address ?? base?.address ?? null,
      city: detail?.city ?? base?.city ?? null,
      state: detail?.state ?? base?.state ?? null,
      pincode: detail?.pincode ?? base?.pincode ?? null,
      distributorType: detail?.distributorType ?? base?.distributorType ?? '',
      isActive: detail?.isActive ?? base?.isActive ?? true,
    };
  }

  private ensureCompanyDetails(distributorId: string): void {
    const tenantIdValue = this.tenantId();
    if (
      !tenantIdValue ||
      this.companyDetailsById()[distributorId] ||
      this.pendingDetailIds.has(distributorId)
    ) {
      return;
    }

    this.pendingDetailIds.add(distributorId);
    this.apiService
      .getById(`Distributor/${tenantIdValue}/GetDistributorById/${distributorId}`)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.pendingDetailIds.delete(distributorId)),
        takeUntil(this.destroy$),
      )
      .subscribe((response: unknown) => {
        if (!response) {
          return;
        }
        const unwrapped = this.unwrapObject(response);
        const normalized = this.normalizeCompany(unwrapped);
        if (!normalized.distributorId) {
          return;
        }
        this.companyDetailsById.update((current) => ({
          ...current,
          [normalized.distributorId]: normalized,
        }));
      });
  }

  private normalizeCompany(raw: Record<string, unknown>): StickerCompanyOption {
    const str = (camel: string, pascal: string): string | null => {
      const val = raw[camel] ?? raw[pascal];
      return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
    };

    const isActiveVal = raw['isActive'] ?? raw['IsActive'];
    const distributorName = String(
      raw['distributorName'] ?? raw['DistributorName'] ?? raw['name'] ?? raw['Name'] ?? '',
    ).trim();
    const distributorType = String(
      raw['distributorType'] ?? raw['DistributorType'] ?? raw['type'] ?? raw['Type'] ?? '',
    )
      .trim()
      .toUpperCase();

    return {
      distributorId: String(
        raw['distributorId'] ?? raw['DistributorId'] ?? raw['id'] ?? raw['Id'] ?? '',
      ).trim(),
      distributorName,
      displayLabel: distributorType
        ? `${distributorName} (${this.formatTypeLabel(distributorType)})`
        : distributorName,
      mobileNumber: String(raw['mobileNumber'] ?? raw['MobileNumber'] ?? '').trim(),
      email: str('email', 'Email'),
      address: str('address', 'Address'),
      city: str('city', 'City'),
      state: str('state', 'State'),
      pincode: str('pincode', 'Pincode'),
      distributorType,
      isActive: isActiveVal === undefined ? true : Boolean(isActiveVal),
    };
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

  private todayDateInput(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private unwrapObject(response: unknown): Record<string, unknown> {
    if (!response || typeof response !== 'object') {
      return {};
    }
    const obj = response as Record<string, unknown>;
    const nested = obj['data'] ?? obj['Data'] ?? obj['result'] ?? obj['Result'];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>;
    }
    return obj;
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

  private getCurrentUserId(): number | null {
    const user = this.authService.currentUser() as {
      id?: unknown;
      userId?: unknown;
      Id?: unknown;
      UserId?: unknown;
    } | null;
    const authId = user?.id ?? user?.userId ?? user?.Id ?? user?.UserId;
    if (authId !== undefined && authId !== null && Number.isFinite(Number(authId))) {
      return Number(authId);
    }

    try {
      const stored = JSON.parse(globalThis.localStorage?.getItem('pm_current_user') || '{}');
      const rawId = stored?.id ?? stored?.userId ?? stored?.Id ?? stored?.UserId;
      if (rawId !== undefined && rawId !== null && Number.isFinite(Number(rawId))) {
        return Number(rawId);
      }
    } catch {
      return null;
    }
    return null;
  }
}
