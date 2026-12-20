import { HttpErrorResponse } from '@angular/common/http';
import { Directive, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { unitTypes } from '../../enum/unitType';
import {
  InventoryDistributorOption,
  InventoryProductOption,
  StockTransactionPayload,
  StockTransactionType,
} from './inventory.models';
import { InventoryService } from './inventory.service';

@Directive()
export abstract class StockTransactionBase implements OnInit, OnDestroy {
  protected readonly fb = inject(FormBuilder);
  protected readonly router = inject(Router);
  protected readonly inventoryService = inject(InventoryService);
     protected readonly destroy$ = new Subject<void>();

  protected abstract readonly transactionType: StockTransactionType;

  protected readonly tenantId = signal<string | null>(null);
  protected readonly products = signal<InventoryProductOption[]>([]);
  protected readonly distributors = signal<InventoryDistributorOption[]>([]);
  protected readonly unitTypeOptions = unitTypes;

  protected readonly isLoadingLookups = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly inventoryForm = this.fb.group({
    productId: [null as number | null, [Validators.required]],
    distributorId: [null as string | null, [Validators.required]],
    transactionDate: [this.todayDateInput(), [Validators.required]],
    qty: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unit: [null as number | null, [Validators.required, Validators.min(0.01)]],
    unitType: [null as string | null, [Validators.required]],
    price: [null as number | null, [Validators.required, Validators.min(0)]],
    remarks: ['', [Validators.maxLength(250)]],
  });

  protected readonly qtyValue = signal<number>(0);
  protected readonly unitValue = signal<number>(0);
  protected readonly priceValue = signal<number>(0);

  protected readonly computedTotalQty = computed(() => {
    const qty = Number(this.qtyValue());
    const unit = Number(this.unitValue());
    if (!Number.isFinite(qty) || !Number.isFinite(unit) || qty < 0 || unit < 0) {
      return 0;
    }
    return Math.round(qty * unit * 100) / 100;
  });

  protected readonly computedTotal = computed(() => {
    const qty = Number(this.qtyValue());
    const price = Number(this.priceValue());
    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty < 0 || price < 0) {
      return 0;
    }
    return Math.round(qty * price * 100) / 100;
  });

  protected readonly availableDistributors = computed(() =>
    this.inventoryService.filterDistributorsForType(this.distributors(), this.transactionType),
  );

  ngOnInit(): void {
    this.inventoryForm.controls.qty.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => this.qtyValue.set(Number(value ?? 0)));

    this.inventoryForm.controls.unit.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => this.unitValue.set(Number(value ?? 0)));

    this.inventoryForm.controls.price.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => this.priceValue.set(Number(value ?? 0)));

    const resolvedTenantId = this.inventoryService.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadLookups(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadLookups(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.isLoadingLookups.set(true);
    this.loadError.set(null);

    this.inventoryService
      .loadLookups(tenantIdValue)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ products, distributors }) => {
          this.isLoadingLookups.set(false);
          this.products.set(products);
          this.distributors.set(distributors);
        },
        error: (err: unknown) => {
          this.isLoadingLookups.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(
            this.inventoryService.extractErrorMessage(
              err,
              'Unable to load products and distributors.',
            ),
          );
        },
      });
  }

  protected onSubmit(): void {
    this.formError.set(null);
    this.actionNotice.set(null);

    if (this.inventoryForm.invalid || this.isSubmitting() || this.isLoadingLookups()) {
      this.inventoryForm.markAllAsTouched();
      return;
    }

    const currentTenantId = this.tenantId();
    if (!currentTenantId) {
      this.formError.set('Tenant ID not found. Please log in again.');
      return;
    }

    const currentUserId = this.inventoryService.getCurrentUserId();
    if (currentUserId === null) {
      this.formError.set('User ID not found. Please log in again.');
      return;
    }

    const raw = this.inventoryForm.getRawValue();
    const productId = Number(raw.productId);
    const distributorId = String(raw.distributorId ?? '').trim();
    const qty = Number(raw.qty);
    const price = Number(raw.price);
    const nowIso = new Date().toISOString();
    const txDateIso = raw.transactionDate ? new Date(raw.transactionDate).toISOString() : nowIso;

    const payload: StockTransactionPayload = {
      productId,
      qty,
      price,
      unit: this.emptyToNull(raw.unit),
      unitType: this.emptyToNull(raw.unitType),
      distributorId,
      remarks: this.emptyToNull(raw.remarks),
      transactionDate: txDateIso,
      createdBy: currentUserId,
      createdDate: nowIso,
    };

    const activeType = this.transactionType;
    this.isSubmitting.set(true);

    this.inventoryService
      .submitTransaction(currentTenantId, activeType, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: unknown) => {
          this.isSubmitting.set(false);
          if (this.inventoryService.isFailureResponse(response)) {
            this.formError.set(
              this.inventoryService.readResponseMessage(response) ||
                `Failed to ${activeType.toLowerCase()} stock.`,
            );
            return;
          }

          const defaultNotice =
            activeType === 'IMPORT'
              ? 'Stock imported successfully.'
              : 'Stock exported successfully.';
          this.actionNotice.set(
            this.inventoryService.readResponseMessage(response) || defaultNotice,
          );
          this.resetForm();
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.formError.set(
            this.inventoryService.extractErrorMessage(
              err,
              `Unable to ${activeType.toLowerCase()} stock.`,
            ),
          );
        },
      });
  }

  protected resetForm(): void {
    this.formError.set(null);
    this.inventoryForm.reset({
      productId: null,
      distributorId: null,
      transactionDate: this.todayDateInput(),
      qty: null,
      unit: null,
      unitType: null,
      price: null,
      remarks: '',
    });
    this.qtyValue.set(0);
    this.unitValue.set(0);
    this.priceValue.set(0);
  }

  protected dismissNotice(): void {
    this.actionNotice.set(null);
  }

  protected hasError(
    controlName: keyof StockTransactionBase['inventoryForm']['controls'],
    errorCode?: string,
  ): boolean {
    const control = this.inventoryForm.controls[controlName];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  private todayDateInput(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private emptyToNull(value: string | number | null | undefined): string | null {
    const trimmed = String(value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}
