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
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import {
  CategoryRecord,
  ProductManagementTab,
  ProductRecord,
  RecordStatusFilter,
  SubCategoryRecord,
} from './product-management.models';

interface FormModalState {
  tab: ProductManagementTab;
  mode: 'add' | 'edit';
  id: number | null;
}

interface ViewModalState {
  tab: ProductManagementTab;
  title: string;
  isActive: boolean;
  fields: ReadonlyArray<{ label: string; value: string }>;
}

interface DeleteModalState {
  tab: ProductManagementTab;
  id: number;
  label: string;
}

const TAB_ITEMS: ReadonlyArray<{ id: ProductManagementTab; label: string }> = [
  { id: 'category', label: 'Category Master' },
  { id: 'subcategory', label: 'Sub Category Master' },
  { id: 'product', label: 'Product Master' },
];

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ id: RecordStatusFilter; label: string }> = [
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
  { id: 'all', label: 'All' },
];

const ACTIVE_FIELD_OPTIONS: ReadonlyArray<{ value: boolean; label: string }> = [
  { value: true, label: 'Active' },
  { value: false, label: 'Inactive' },
];

@Component({
  selector: 'app-product-management',
  imports: [
    DatePipe,
    FormsModule,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    NgSelectComponent,
  ],
  templateUrl: './product-management.html',
  styleUrl: './product-management.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class ProductManagement implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly tabs = TAB_ITEMS;
  protected readonly statusOptions = STATUS_FILTER_OPTIONS;
  protected readonly activeFieldOptions = ACTIVE_FIELD_OPTIONS;
  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];

  protected readonly categoryColumns: readonly string[] = [
    'name',
    'description',
    'displayOrder',
    'status',
    'created',
    'actions',
  ];
  protected readonly subCategoryColumns: readonly string[] = [
    'code',
    'name',
    'category',
    'displayOrder',
    'status',
    'actions',
  ];
  protected readonly productColumns: readonly string[] = [
    'code',
    'name',
    'category',
    'subCategory',
    'brand',
    'status',
    'actions',
  ];

  protected readonly activeTab = signal<ProductManagementTab>('category');
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<RecordStatusFilter>('active');

  // Pagination state
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  // Module table collections from backend API
  protected readonly categories = signal<CategoryRecord[]>([]);
  protected readonly subCategories = signal<SubCategoryRecord[]>([]);
  protected readonly products = signal<ProductRecord[]>([]);

  // Active dropdown reference collections from backend API
  protected readonly activeCategories = signal<CategoryRecord[]>([]);
  protected readonly productFormSubCategories = signal<SubCategoryRecord[]>([]);
  protected readonly productFilterSubCategories = signal<SubCategoryRecord[]>([]);

  // Toolbar filter signals
  protected readonly subCategoryFilterCategoryId = signal<number | null>(null);
  protected readonly productFilterCategoryId = signal<number | null>(null);
  protected readonly productFilterSubCategoryId = signal<number | null>(null);

  // Loading & feedback state
  protected readonly isLoading = signal(false);
  protected readonly isSubCategoriesLoading = signal(false);
  protected readonly isModalLoading = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isDeleting = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly modalError = signal<string | null>(null);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly formModal = signal<FormModalState | null>(null);
  protected readonly viewModal = signal<ViewModalState | null>(null);
  protected readonly deleteModal = signal<DeleteModalState | null>(null);

  // Reactive forms matching backend DTOs (with editable isActive in create & edit)
  protected readonly categoryForm = this.fb.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(255)]],
    displayOrder: [0, [Validators.required, Validators.min(0)]],
    isActive: [true, [Validators.required]],
  });

  protected readonly subCategoryForm = this.fb.group({
    categoryId: [null as number | null, [Validators.required]],
    subCategoryCode: ['', [Validators.maxLength(30)]],
    subCategoryName: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(255)]],
    displayOrder: [0 as number | null, [Validators.required, Validators.min(0)]],
    isActive: [true as boolean | null, [Validators.required]],
  });

  protected readonly productForm = this.fb.group({
    productName: ['', [Validators.required, Validators.maxLength(50)]],
    productCode: ['', [Validators.maxLength(50)]],
    description: ['', [Validators.maxLength(200)]],
    categoryId: [null as number | null, [Validators.required]],
    subCategoryId: [{ value: null as number | null, disabled: true }, [Validators.required]],
    brandName: ['', [Validators.maxLength(100)]],
    productType: ['', [Validators.maxLength(20)]],
    isActive: [true as boolean | null, [Validators.required]],
  });

  protected readonly filteredCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.categories();
    if (!query) {
      return list;
    }
    return list.filter(
      (item) =>
        item.categoryName.toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query),
    );
  });

  protected readonly filteredSubCategories = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.subCategories();
    if (!query) {
      return list;
    }
    return list.filter(
      (item) =>
        item.subCategoryName.toLowerCase().includes(query) ||
        (item.subCategoryCode ?? '').toLowerCase().includes(query) ||
        (item.categoryName ?? '').toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query),
    );
  });

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const list = this.products();
    if (!query) {
      return list;
    }
    return list.filter(
      (item) =>
        item.productName.toLowerCase().includes(query) ||
        (item.productCode ?? '').toLowerCase().includes(query) ||
        (item.categoryName ?? '').toLowerCase().includes(query) ||
        (item.subCategoryName ?? '').toLowerCase().includes(query) ||
        (item.brandName ?? '').toLowerCase().includes(query) ||
        (item.productType ?? '').toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query),
    );
  });

  protected readonly activeTotalItems = computed(() => {
    switch (this.activeTab()) {
      case 'category':
        return this.filteredCategories().length;
      case 'subcategory':
        return this.filteredSubCategories().length;
      case 'product':
        return this.filteredProducts().length;
    }
  });

  protected readonly totalPages = computed(() => {
    const size = Math.max(1, this.pageSize());
    return Math.max(1, Math.ceil(this.activeTotalItems() / size));
  });

  protected readonly safePageIndex = computed(() =>
    Math.min(Math.max(0, this.pageIndex()), this.totalPages() - 1),
  );

  protected readonly rangeLabel = computed(() => {
    const total = this.activeTotalItems();
    if (total === 0) {
      return '0 of 0';
    }
    const size = Math.max(1, this.pageSize());
    const start = this.safePageIndex() * size + 1;
    const end = Math.min((this.safePageIndex() + 1) * size, total);
    return `${start}–${end} of ${total}`;
  });

  protected readonly paginatedCategories = computed(() =>
    this.slicePage(this.filteredCategories()),
  );
  protected readonly paginatedSubCategories = computed(() =>
    this.slicePage(this.filteredSubCategories()),
  );
  protected readonly paginatedProducts = computed(() => this.slicePage(this.filteredProducts()));

  ngOnInit(): void {
    this.setupProductCategoryDependency();
    this.loadActiveCategories();
    this.loadActiveTabData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected selectTab(tab: ProductManagementTab): void {
    this.activeTab.set(tab);
    this.searchQuery.set('');
    this.statusFilter.set('active');
    this.pageIndex.set(0);
    this.actionNotice.set(null);
    this.loadError.set(null);
    this.closeAllModals();
    if (tab === 'product' && this.productFilterSubCategories().length === 0) {
      this.loadProductFilterSubCategories(this.productFilterCategoryId());
    }
    this.loadActiveTabData();
  }

  protected refreshCurrentTab(): void {
    this.loadActiveCategories();
    this.loadActiveTabData();
  }

  protected onPageSizeChange(event: Event): void {
    const nextSize = Number((event.target as HTMLSelectElement).value);
    if (!Number.isFinite(nextSize) || nextSize <= 0) {
      return;
    }
    this.pageSize.set(nextSize);
    this.pageIndex.set(0);
  }

  protected goToFirstPage(): void {
    if (this.safePageIndex() > 0) {
      this.pageIndex.set(0);
    }
  }

  protected goToPreviousPage(): void {
    if (this.safePageIndex() > 0) {
      this.pageIndex.set(this.safePageIndex() - 1);
    }
  }

  protected goToNextPage(): void {
    if (this.safePageIndex() < this.totalPages() - 1) {
      this.pageIndex.set(this.safePageIndex() + 1);
    }
  }

  protected goToLastPage(): void {
    const last = this.totalPages() - 1;
    if (this.safePageIndex() < last) {
      this.pageIndex.set(last);
    }
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  protected onStatusFilterChange(value: RecordStatusFilter | null): void {
    this.statusFilter.set(value ?? 'active');
    this.pageIndex.set(0);
    this.loadActiveTabData();
  }

  protected onSubCategoryFilterChange(categoryId: number | null): void {
    this.subCategoryFilterCategoryId.set(categoryId ?? null);
    this.pageIndex.set(0);
    this.loadSubCategories();
  }

  protected onProductCategoryFilterChange(categoryId: number | null): void {
    const catId = categoryId ?? null;
    this.productFilterCategoryId.set(catId);
    this.productFilterSubCategoryId.set(null);
    this.pageIndex.set(0);
    this.loadProductFilterSubCategories(catId);
    this.loadProducts();
  }

  protected onProductSubCategoryFilterChange(subCategoryId: number | null): void {
    this.productFilterSubCategoryId.set(subCategoryId ?? null);
    this.pageIndex.set(0);
    this.loadProducts();
  }

  protected dismissNotice(): void {
    this.actionNotice.set(null);
  }

  protected openAddModal(): void {
    const tab = this.activeTab();
    this.actionNotice.set(null);
    this.modalError.set(null);
    this.isModalLoading.set(false);
    this.resetTabForm(tab);
    this.formModal.set({ tab, mode: 'add', id: null });
  }

  protected openEditCategory(item: CategoryRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.formModal.set({ tab: 'category', mode: 'edit', id: item.id });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetCategoryById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<CategoryRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load category details.');
            return;
          }
          this.categoryForm.reset({
            categoryName: detail.categoryName,
            description: detail.description ?? '',
            displayOrder: detail.displayOrder ?? 0,
            isActive: detail.isActive,
          });
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load category details.');
        },
      });
  }

  protected openEditSubCategory(item: SubCategoryRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.formModal.set({ tab: 'subcategory', mode: 'edit', id: item.id });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetSubCategoryById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<SubCategoryRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load sub-category details.');
            return;
          }
          this.subCategoryForm.reset({
            categoryId: detail.categoryId,
            subCategoryCode: detail.subCategoryCode ?? '',
            subCategoryName: detail.subCategoryName,
            description: detail.description ?? '',
            displayOrder: detail.displayOrder ?? 0,
            isActive: detail.isActive,
          });
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load sub-category details.');
        },
      });
  }

  protected openEditProduct(item: ProductRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.formModal.set({ tab: 'product', mode: 'edit', id: item.id });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetProductById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<ProductRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load product details.');
            return;
          }
          const categoryId = detail.categoryId ?? null;
          if (categoryId !== null) {
            this.loadSubCategoriesForProductForm(categoryId, detail.subCategoryId ?? null);
          } else {
            this.productFormSubCategories.set([]);
            this.productForm.controls.subCategoryId.disable({ emitEvent: false });
          }

          this.productForm.reset(
            {
              productName: detail.productName,
              productCode: detail.productCode ?? '',
              description: detail.description ?? '',
              categoryId,
              subCategoryId: detail.subCategoryId ?? null,
              brandName: detail.brandName ?? '',
              productType: detail.productType ?? '',
              isActive: detail.isActive,
            },
            { emitEvent: false },
          );
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load product details.');
        },
      });
  }

  protected openViewCategory(item: CategoryRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.viewModal.set({
      tab: 'category',
      title: 'Category Details',
      isActive: item.isActive,
      fields: [],
    });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetCategoryById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<CategoryRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load category details.');
            return;
          }
          this.viewModal.set({
            tab: 'category',
            title: 'Category Details',
            isActive: detail.isActive,
            fields: [
              { label: 'Category Name', value: detail.categoryName },
              { label: 'Display Order', value: String(detail.displayOrder ?? 0) },
              { label: 'Description', value: detail.description || '—' },
              { label: 'Status', value: detail.isActive ? 'Active' : 'Inactive' },
              { label: 'Created Date', value: this.formatDate(detail.createdDate) },
              { label: 'Updated Date', value: this.formatDate(detail.updatedDate) },
            ],
          });
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load category details.');
        },
      });
  }

  protected openViewSubCategory(item: SubCategoryRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.viewModal.set({
      tab: 'subcategory',
      title: 'Sub Category Details',
      isActive: item.isActive,
      fields: [],
    });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetSubCategoryById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<SubCategoryRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load sub-category details.');
            return;
          }
          this.viewModal.set({
            tab: 'subcategory',
            title: 'Sub Category Details',
            isActive: detail.isActive,
            fields: [
              { label: 'Sub Category Code', value: detail.subCategoryCode || '—' },
              { label: 'Sub Category Name', value: detail.subCategoryName },
              { label: 'Category', value: detail.categoryName || `#${detail.categoryId}` },
              { label: 'Display Order', value: String(detail.displayOrder ?? 0) },
              { label: 'Description', value: detail.description || '—' },
              { label: 'Status', value: detail.isActive ? 'Active' : 'Inactive' },
              { label: 'Created Date', value: this.formatDate(detail.createdDate) },
              { label: 'Updated Date', value: this.formatDate(detail.updatedDate) },
            ],
          });
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load sub-category details.');
        },
      });
  }

  protected openViewProduct(item: ProductRecord): void {
    this.modalError.set(null);
    this.isModalLoading.set(true);
    this.viewModal.set({
      tab: 'product',
      title: 'Product Details',
      isActive: item.isActive,
      fields: [],
    });

    this.apiService
      .getById<any>(this.buildEndpoint(`GetProductById/${item.id}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isModalLoading.set(false);
          const detail = this.unwrapItem<ProductRecord>(response);
          if (!detail) {
            this.modalError.set('Unable to load product details.');
            return;
          }
          this.viewModal.set({
            tab: 'product',
            title: 'Product Details',
            isActive: detail.isActive,
            fields: [
              { label: 'Product Code', value: detail.productCode || '—' },
              { label: 'Product Name', value: detail.productName },
              { label: 'Category', value: detail.categoryName || '—' },
              { label: 'Sub Category', value: detail.subCategoryName || '—' },
              { label: 'Brand Name', value: detail.brandName || '—' },
              { label: 'Product Type', value: detail.productType || '—' },
              { label: 'Description', value: detail.description || '—' },
              { label: 'Status', value: detail.isActive ? 'Active' : 'Inactive' },
            ],
          });
        },
        error: (err) => {
          this.isModalLoading.set(false);
          this.handleModalLoadError(err, 'Unable to load product details.');
        },
      });
  }

  protected openDeleteModal(tab: ProductManagementTab, id: number, label: string): void {
    this.deleteError.set(null);
    this.deleteModal.set({ tab, id, label });
  }

  protected closeFormModal(): void {
    this.formModal.set(null);
    this.modalError.set(null);
  }

  protected closeViewModal(): void {
    this.viewModal.set(null);
    this.modalError.set(null);
  }

  protected closeDeleteModal(): void {
    this.deleteModal.set(null);
    this.deleteError.set(null);
  }

  protected onSaveForm(): void {
    const modal = this.formModal();
    if (!modal || this.isSaving() || this.isModalLoading()) {
      return;
    }

    const activeForm = this.getFormForTab(modal.tab);
    if (activeForm.invalid) {
      activeForm.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.modalError.set(null);
    const currentUserId = this.getCurrentUserId();
    const tenantId = this.getTenantId();

    if (modal.tab === 'category') {
      const formValues = this.categoryForm.getRawValue();
      const basePayload = {
        tenantId,
        categoryName: formValues.categoryName.trim(),
        description: this.emptyToNull(formValues.description),
        displayOrder: Number(formValues.displayOrder ?? 0),
        isActive: Boolean(formValues.isActive),
      };

      const request$ =
        modal.mode === 'edit' && modal.id !== null
          ? this.apiService.update(this.buildEndpoint(`UpdateCategory/${modal.id}`), {
              ...basePayload,
              updatedBy: currentUserId,
            })
          : this.apiService.create(this.buildEndpoint('SaveCategory'), {
              ...basePayload,
              createdBy: currentUserId,
            });

      request$.pipe(takeUntil(this.destroy$)).subscribe({
        next: (response: any) => {
          this.isSaving.set(false);
          if (response?.success === false) {
            this.modalError.set(response?.message || 'Failed to save category.');
            return;
          }
          const saved = this.unwrapItem<CategoryRecord>(response);
          const name = saved?.categoryName || basePayload.categoryName;
          this.actionNotice.set(
            modal.mode === 'edit' ? `Updated category "${name}".` : `Created category "${name}".`,
          );
          this.closeFormModal();
          this.loadActiveCategories();
          this.loadCategories();
        },
        error: (err) => {
          this.isSaving.set(false);
          this.handleSaveError(err);
        },
      });
      return;
    }

    if (modal.tab === 'subcategory') {
      const formValues = this.subCategoryForm.getRawValue();
      const basePayload = {
        tenantId,
        categoryId: Number(formValues.categoryId),
        subCategoryCode: this.emptyToNull(formValues.subCategoryCode),
        subCategoryName: (formValues.subCategoryName ?? '').trim(),
        description: this.emptyToNull(formValues.description),
        displayOrder: Number(formValues.displayOrder ?? 0),
        isActive: Boolean(formValues.isActive),
      };

      const request$ =
        modal.mode === 'edit' && modal.id !== null
          ? this.apiService.update(this.buildEndpoint(`UpdateSubCategory/${modal.id}`), {
              ...basePayload,
              updatedBy: currentUserId,
            })
          : this.apiService.create(this.buildEndpoint('SaveSubCategory'), {
              ...basePayload,
              createdBy: currentUserId,
            });

      request$.pipe(takeUntil(this.destroy$)).subscribe({
        next: (response: any) => {
          this.isSaving.set(false);
          if (response?.success === false) {
            this.modalError.set(response?.message || 'Failed to save sub-category.');
            return;
          }
          const saved = this.unwrapItem<SubCategoryRecord>(response);
          const name = saved?.subCategoryName || basePayload.subCategoryName;
          this.actionNotice.set(
            modal.mode === 'edit'
              ? `Updated sub-category "${name}".`
              : `Created sub-category "${name}".`,
          );
          this.closeFormModal();
          this.loadSubCategories();
        },
        error: (err) => {
          this.isSaving.set(false);
          this.handleSaveError(err);
        },
      });
      return;
    }

    const formValues = this.productForm.getRawValue();
    const basePayload = {
      tenantId,
      productName: (formValues.productName ?? '').trim(),
      productCode: this.emptyToNull(formValues.productCode),
      description: this.emptyToNull(formValues.description),
      categoryId: formValues.categoryId !== null ? Number(formValues.categoryId) : null,
      subCategoryId: formValues.subCategoryId !== null ? Number(formValues.subCategoryId) : null,
      brandName: this.emptyToNull(formValues.brandName),
      productType: this.emptyToNull(formValues.productType),
      isActive: Boolean(formValues.isActive),
    };

    const request$ =
      modal.mode === 'edit' && modal.id !== null
        ? this.apiService.update(this.buildEndpoint(`UpdateProduct/${modal.id}`), {
            ...basePayload,
            updatedBy: currentUserId,
          })
        : this.apiService.create(this.buildEndpoint('SaveProduct'), {
            ...basePayload,
            createdBy: currentUserId,
          });

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: any) => {
        this.isSaving.set(false);
        if (response?.success === false) {
          this.modalError.set(response?.message || 'Failed to save product.');
          return;
        }
        const saved = this.unwrapItem<ProductRecord>(response);
        const name = saved?.productName || basePayload.productName;
        this.actionNotice.set(
          modal.mode === 'edit' ? `Updated product "${name}".` : `Created product "${name}".`,
        );
        this.closeFormModal();
        this.loadProducts();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.handleSaveError(err);
      },
    });
  }

  protected confirmSoftDelete(): void {
    const modal = this.deleteModal();
    if (!modal || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteError.set(null);
    const query = this.buildQuery({ updatedBy: this.getCurrentUserId() ?? undefined });

    const endpoint =
      modal.tab === 'category'
        ? this.buildEndpoint(`DeleteCategory/${modal.id}${query}`)
        : modal.tab === 'subcategory'
          ? this.buildEndpoint(`DeleteSubCategory/${modal.id}${query}`)
          : this.buildEndpoint(`DeleteProduct/${modal.id}${query}`);

    this.apiService
      .delete(endpoint)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isDeleting.set(false);
          if (response?.success === false) {
            this.deleteError.set(response?.message || 'Unable to deactivate record.');
            return;
          }
          this.actionNotice.set(`Deactivated "${modal.label}".`);
          this.closeDeleteModal();
          this.loadActiveCategories();
          this.loadActiveTabData();
        },
        error: (err) => {
          this.isDeleting.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.deleteError.set(this.extractErrorMessage(err, 'Unable to deactivate record.'));
        },
      });
  }

  protected getModalTitle(modal: FormModalState): string {
    const prefix = modal.mode === 'add' ? 'Add' : 'Edit';
    switch (modal.tab) {
      case 'category':
        return `${prefix} Category`;
      case 'subcategory':
        return `${prefix} Sub Category`;
      case 'product':
        return `${prefix} Product`;
    }
  }

  protected getAddButtonLabel(): string {
    switch (this.activeTab()) {
      case 'category':
        return '+ Add Category';
      case 'subcategory':
        return '+ Add Sub Category';
      case 'product':
        return '+ Add Product';
    }
  }

  protected getSearchPlaceholder(): string {
    switch (this.activeTab()) {
      case 'category':
        return 'Search by category name or description';
      case 'subcategory':
        return 'Search by sub category code, name, or category';
      case 'product':
        return 'Search by product code, name, category, brand, or type';
    }
  }

  protected hasFormError(form: FormGroup, controlName: string, errorCode?: string): boolean {
    const control = form.get(controlName);
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  protected onEscape(): void {
    this.closeAllModals();
  }

  private slicePage<T>(items: readonly T[]): T[] {
    const size = Math.max(1, this.pageSize());
    const start = this.safePageIndex() * size;
    return items.slice(start, start + size);
  }

  private loadActiveCategories(): void {
    const query = this.buildQuery(this.buildStatusParams('active'));
    this.apiService
      .list(this.buildEndpoint(`GetCategories${query}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => this.activeCategories.set(this.unwrapList<CategoryRecord>(response)),
        error: (err) => this.handleUnauthorized(err),
      });
  }

  private loadActiveTabData(): void {
    switch (this.activeTab()) {
      case 'category':
        this.loadCategories();
        break;
      case 'subcategory':
        this.loadSubCategories();
        break;
      case 'product':
        this.loadProducts();
        break;
    }
  }

  private loadCategories(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const query = this.buildQuery(this.buildStatusParams(this.statusFilter()));

    this.apiService
      .list(this.buildEndpoint(`GetCategories${query}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.categories.set(this.unwrapList<CategoryRecord>(response));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.handleLoadError(err, 'Unable to load categories.');
        },
      });
  }

  private loadSubCategories(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const query = this.buildQuery({
      ...this.buildStatusParams(this.statusFilter()),
      categoryId: this.subCategoryFilterCategoryId() ?? undefined,
    });

    this.apiService
      .list(this.buildEndpoint(`GetSubCategories${query}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.subCategories.set(this.unwrapList<SubCategoryRecord>(response));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.handleLoadError(err, 'Unable to load sub-categories.');
        },
      });
  }

  private loadProducts(): void {
    this.isLoading.set(true);
    this.loadError.set(null);
    const query = this.buildQuery({
      ...this.buildStatusParams(this.statusFilter()),
      categoryId: this.productFilterCategoryId() ?? undefined,
      subCategoryId: this.productFilterSubCategoryId() ?? undefined,
    });

    this.apiService
      .list(this.buildEndpoint(`GetProducts${query}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          this.products.set(this.unwrapList<ProductRecord>(response));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.handleLoadError(err, 'Unable to load products.');
        },
      });
  }

  private loadProductFilterSubCategories(categoryId: number | null): void {
    const query =
      categoryId !== null
        ? this.buildQuery({ isActive: true, categoryId })
        : this.buildQuery(this.buildStatusParams('active'));

    const request$ =
      categoryId !== null
        ? this.apiService.listsubcategory(this.buildEndpoint(`GetSubCategories${query}`))
        : this.apiService.list(this.buildEndpoint(`GetSubCategories${query}`));

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) =>
        this.productFilterSubCategories.set(this.unwrapList<SubCategoryRecord>(response)),
      error: (err) => this.handleUnauthorized(err),
    });
  }

  private setupProductCategoryDependency(): void {
    this.productForm.controls.categoryId.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((categoryId) => {
        const numericId = categoryId !== null ? Number(categoryId) : null;
        if (numericId === null || Number.isNaN(numericId)) {
          this.productFormSubCategories.set([]);
          this.productForm.controls.subCategoryId.setValue(null, { emitEvent: false });
          this.productForm.controls.subCategoryId.disable({ emitEvent: false });
          return;
        }
        this.loadSubCategoriesForProductForm(numericId, null);
      });
  }

  private loadSubCategoriesForProductForm(
    categoryId: number,
    preserveSubCategoryId: number | null,
  ): void {
    const subCtrl = this.productForm.controls.subCategoryId;
    this.isSubCategoriesLoading.set(true);
    subCtrl.disable({ emitEvent: false });

    const query = this.buildQuery({ isActive: true, categoryId });
    this.apiService
      .listsubcategory(this.buildEndpoint(`GetSubCategories${query}`))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isSubCategoriesLoading.set(false);
          const items = this.unwrapList<SubCategoryRecord>(response);
          this.productFormSubCategories.set(items);
          subCtrl.enable({ emitEvent: false });
          if (
            preserveSubCategoryId !== null &&
            items.some((sc) => sc.id === preserveSubCategoryId)
          ) {
            subCtrl.setValue(preserveSubCategoryId, { emitEvent: false });
          } else {
            subCtrl.setValue(null, { emitEvent: false });
          }
        },
        error: (err) => {
          this.isSubCategoriesLoading.set(false);
          this.productFormSubCategories.set([]);
          this.handleUnauthorized(err);
        },
      });
  }

  private resetTabForm(tab: ProductManagementTab): void {
    if (tab === 'category') {
      this.categoryForm.reset({
        categoryName: '',
        description: '',
        displayOrder: 0,
        isActive: true,
      });
    } else if (tab === 'subcategory') {
      this.subCategoryForm.reset({
        categoryId: null,
        subCategoryCode: '',
        subCategoryName: '',
        description: '',
        displayOrder: 0,
        isActive: true,
      });
    } else if (tab === 'product') {
      this.productFormSubCategories.set([]);
      this.productForm.controls.subCategoryId.disable({ emitEvent: false });
      this.productForm.reset(
        {
          productName: '',
          productCode: '',
          description: '',
          categoryId: null,
          subCategoryId: null,
          brandName: '',
          productType: '',
          isActive: true,
        },
        { emitEvent: false },
      );
    }
  }

  private getFormForTab(tab: ProductManagementTab): FormGroup {
    switch (tab) {
      case 'category':
        return this.categoryForm;
      case 'subcategory':
        return this.subCategoryForm;
      case 'product':
        return this.productForm;
    }
  }

  private closeAllModals(): void {
    this.formModal.set(null);
    this.viewModal.set(null);
    this.deleteModal.set(null);
    this.modalError.set(null);
    this.deleteError.set(null);
  }

  private buildEndpoint(action: string): string {
    const tenantId = this.getTenantId();
    return tenantId !== null ? `Product/${tenantId}/${action}` : `Product/${action}`;
  }

  private getTenantId(): number | string | null {
    const currentUser = this.authService.currentUser() as {
      tenantId?: unknown;
      TenantId?: unknown;
    } | null;
    const authTenantId = currentUser?.tenantId ?? currentUser?.TenantId;
    if (typeof authTenantId === 'number' || typeof authTenantId === 'string') {
      if (authTenantId !== '') {
        return authTenantId;
      }
    }
    try {
      const stored = JSON.parse(globalThis.localStorage?.getItem('pm_current_user') || '{}');
      const userTenantId = stored?.tenantId ?? stored?.TenantId ?? stored?.tenant_id;
      if (userTenantId !== undefined && userTenantId !== null && userTenantId !== '') {
        return userTenantId;
      }
      const fallbackTenantId =
        globalThis.localStorage?.getItem('pm_tenant_id') ??
        globalThis.localStorage?.getItem('tenantId');
      if (fallbackTenantId !== null && fallbackTenantId !== '') {
        return fallbackTenantId;
      }
    } catch {
      return null;
    }
    return null;
  }

  private buildStatusParams(status: RecordStatusFilter): Record<string, boolean | undefined> {
    if (status === 'all') {
      return { includeAll: true };
    }
    return {
      isActive: status === 'active',
      includeAll: false,
    };
  }

  private buildQuery(params: Record<string, string | number | boolean | undefined>): string {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null);
    if (entries.length === 0) {
      return '';
    }
    const search = new URLSearchParams();
    for (const [key, value] of entries) {
      search.set(key, String(value));
    }
    return `?${search.toString()}`;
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

  private handleUnauthorized(err: unknown): void {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      void this.router.navigate(['/login']);
    }
  }

  private handleLoadError(err: unknown, fallback: string): void {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      void this.router.navigate(['/login']);
      return;
    }
    this.loadError.set(this.extractErrorMessage(err, fallback));
  }

  private handleModalLoadError(err: unknown, fallback: string): void {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      void this.router.navigate(['/login']);
      return;
    }
    this.modalError.set(this.extractErrorMessage(err, fallback));
  }

  private handleSaveError(err: unknown): void {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      void this.router.navigate(['/login']);
      return;
    }
    this.modalError.set(this.extractErrorMessage(err, 'Unable to save record. Please try again.'));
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

  private emptyToNull(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private formatDate(iso: string | null | undefined): string {
    if (!iso) {
      return '—';
    }
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
  }
}
