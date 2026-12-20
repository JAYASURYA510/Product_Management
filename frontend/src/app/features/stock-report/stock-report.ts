import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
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
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { Subject, catchError, forkJoin, of, takeUntil } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';
import { buildStockReportXlsxBlob } from './stock-report-export';
import {
  ReportCategoryOption,
  ReportDistributorOption,
  ReportProductOption,
  StockReportFilter,
  StockReportRecord,
  StockReportSummary,
  StockTransactionFilterType,
} from './stock-report.models';

const STOCK_TYPE_OPTIONS: ReadonlyArray<{ id: StockTransactionFilterType; label: string }> = [
  { id: 'ALL', label: 'All Types' },
  { id: 'IMPORT', label: 'Inward (Import)' },
  { id: 'EXPORT', label: 'Outward (Export)' },
];

const EMPTY_SUMMARY: StockReportSummary = {
  totalProducts: 0,
  totalRecords: 0,
  totalImportCount: 0,
  totalExportCount: 0,
  totalInwardQty: 0,
  totalOutwardQty: 0,
  totalInwardValue: 0,
  totalOutwardValue: 0,
  balanceStock: 0,
  totalStockValue: 0,
};

@Component({
  selector: 'app-stock-report',
  imports: [
    CurrencyPipe,
    DatePipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatButtonModule,
    MatTableModule,
    NgSelectComponent,
  ],
  templateUrl: './stock-report.html',
  styleUrl: './stock-report.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class StockReport implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiService = inject(CommanService);
  private readonly destroy$ = new Subject<void>();

  protected readonly stockTypeOptions = STOCK_TYPE_OPTIONS;
  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];
  protected readonly displayedColumns: readonly string[] = [
    'stockType',
    'product',
    'category',
    'distributor',
    'qty',
    'price',
    'total',
    'balanceStock',
    'stockValue',
    'actions',
  ];

  protected readonly filterForm = this.fb.group({
    fromDate: [this.defaultFromDateInput(), [Validators.required]],
    toDate: [this.defaultToDateInput(), [Validators.required]],
    stockType: ['ALL' as StockTransactionFilterType],
    categoryId: [null as number | null],
    productId: [null as number | null],
    distributorId: [null as string | null],
  });

  protected readonly tenantId = signal<string | null>(null);
  protected readonly categories = signal<ReportCategoryOption[]>([]);
  protected readonly products = signal<ReportProductOption[]>([]);
  protected readonly distributors = signal<ReportDistributorOption[]>([]);

  protected readonly selectedCategoryId = signal<number | null>(null);

  protected readonly summary = signal<StockReportSummary>({ ...EMPTY_SUMMARY });
  protected readonly records = signal<StockReportRecord[]>([]);
  protected readonly searchQuery = signal('');

  protected readonly isLoading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly isPreviewOpen = signal(false);
  protected readonly printTargetRecord = signal<StockReportRecord | null>(null);
  protected readonly generatedAt = signal(new Date());

  protected readonly filteredProducts = computed(() => {
    const categoryId = this.selectedCategoryId();
    return this.products().filter((item) => {
      if (categoryId !== null && item.categoryId !== categoryId) {
        return false;
      }
      return true;
    });
  });

  protected readonly printableRecords = computed(() => {
    const target = this.printTargetRecord();
    return target ? [target] : this.filteredRecords();
  });

  protected readonly printableSummary = computed<StockReportSummary>(() => {
    const target = this.printTargetRecord();
    if (!target) {
      return this.summary();
    }
    const isImport = target.stockType.trim().toUpperCase() === 'IMPORT';
    const isExport = target.stockType.trim().toUpperCase() === 'EXPORT';
    return {
      totalProducts: 1,
      totalRecords: 1,
      totalImportCount: isImport ? 1 : 0,
      totalExportCount: isExport ? 1 : 0,
      totalInwardQty: isImport ? target.qty : 0,
      totalOutwardQty: isExport ? target.qty : 0,
      totalInwardValue: isImport ? target.total : 0,
      totalOutwardValue: isExport ? target.total : 0,
      balanceStock: target.balanceStock,
      totalStockValue: target.stockValue,
    };
  });

  protected readonly printFromLocation = computed(() => {
    const unique = Array.from(
      new Set(
        this.printableRecords()
          .map((item) => (item.fromAddress ?? '').trim())
          .filter((addr) => addr.length > 0),
      ),
    );
    return unique.length > 0 ? unique.join(' | ') : '—';
  });

  protected readonly printToLocation = computed(() => {
    const unique = Array.from(
      new Set(
        this.printableRecords()
          .map((item) => (item.toAddress ?? '').trim())
          .filter((addr) => addr.length > 0),
      ),
    );
    return unique.length > 0 ? unique.join(' | ') : '—';
  });

  protected readonly filteredRecords = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const rows = this.records();
    if (!query) {
      return rows;
    }
    return rows.filter(
      (item) =>
        item.transactionNo.toLowerCase().includes(query) ||
        item.productName.toLowerCase().includes(query) ||
        (item.brandName ?? '').toLowerCase().includes(query) ||
        (item.categoryName ?? '').toLowerCase().includes(query) ||
        (item.subCategoryName ?? '').toLowerCase().includes(query) ||
        (item.distributorName ?? '').toLowerCase().includes(query),
    );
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

  protected readonly activeFilterSummary = computed(() => {
    const raw = this.filterForm.getRawValue();
    const parts: string[] = [];
    if (raw.fromDate) {
      parts.push(`From: ${raw.fromDate}`);
    }
    if (raw.toDate) {
      parts.push(`To: ${raw.toDate}`);
    }
    if (raw.stockType && raw.stockType !== 'ALL') {
      parts.push(`Type: ${raw.stockType}`);
    }
    if (raw.categoryId != null) {
      const cat = this.categories().find((c) => c.id === raw.categoryId);
      if (cat) {
        parts.push(`Category: ${cat.categoryName}`);
      }
    }
    if (raw.productId != null) {
      const prod = this.products().find((p) => p.id === raw.productId);
      if (prod) {
        parts.push(`Product: ${prod.productName}`);
      }
    }
    if (raw.distributorId) {
      const dist = this.distributors().find((d) => d.distributorId === raw.distributorId);
      if (dist) {
        parts.push(`Distributor: ${dist.distributorName}`);
      }
    }
    return parts.join(' | ') || 'All Records';
  });

  ngOnInit(): void {
    this.filterForm.controls.categoryId.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((categoryId) => {
        const normalized = categoryId != null ? Number(categoryId) : null;
        this.selectedCategoryId.set(normalized);

        const currentProdId = this.filterForm.controls.productId.value;
        if (
          currentProdId != null &&
          !this.filteredProducts().some((p) => p.id === currentProdId)
        ) {
          this.filterForm.controls.productId.setValue(null, { emitEvent: false });
        }
      });

    const resolvedTenantId = this.resolveTenantId();
    this.tenantId.set(resolvedTenantId);

    if (!resolvedTenantId) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    this.loadFilterLookups(resolvedTenantId);
    this.fetchReport(resolvedTenantId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected loadFilterLookups(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      return;
    }

    forkJoin({
      categories: this.apiService
        .list(`Product/${tenantIdValue}/GetCategories?isActive=true`)
        .pipe(catchError(() => of([]))),
      products: this.apiService
        .list(`Product/${tenantIdValue}/GetProducts?isActive=true`)
        .pipe(catchError(() => of([]))),
      distributors: this.apiService
        .list(`Distributor/${tenantIdValue}/GetActiveDistributors`)
        .pipe(
          catchError(() =>
            this.apiService
              .list(`Distributor/${tenantIdValue}/GetAllDistributors`)
              .pipe(catchError(() => of([]))),
          ),
        ),
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ categories, products, distributors }) => {
        this.categories.set(
          this.unwrapList<Record<string, unknown>>(categories)
            .map((item) => ({
              id: Number(item['id'] ?? item['Id'] ?? 0),
              categoryName: String(item['categoryName'] ?? item['CategoryName'] ?? '').trim(),
            }))
            .filter((item) => item.id > 0 && item.categoryName.length > 0),
        );

        this.products.set(
          this.unwrapList<Record<string, unknown>>(products)
            .map((item) => {
              const cat = item['categoryId'] ?? item['CategoryId'];
              const sub = item['subCategoryId'] ?? item['SubCategoryId'];
              return {
                id: Number(item['id'] ?? item['productId'] ?? item['Id'] ?? 0),
                productName: String(item['productName'] ?? item['ProductName'] ?? '').trim(),
                categoryId: cat != null ? Number(cat) : null,
                subCategoryId: sub != null ? Number(sub) : null,
              };
            })
            .filter((item) => item.id > 0 && item.productName.length > 0),
        );

        this.distributors.set(
          this.unwrapList<Record<string, unknown>>(distributors)
            .map((item) => ({
              distributorId: String(
                item['distributorId'] ?? item['id'] ?? item['DistributorId'] ?? item['Id'] ?? '',
              ).trim(),
              distributorName: String(
                item['distributorName'] ??
                  item['name'] ??
                  item['DistributorName'] ??
                  item['Name'] ??
                  '',
              ).trim(),
            }))
            .filter((item) => item.distributorId.length > 0 && item.distributorName.length > 0),
        );
      });
  }

  protected onApplyFilters(): void {
    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      return;
    }
    this.fetchReport();
  }

  protected fetchReport(tenantIdValue: string | null = this.tenantId()): void {
    if (!tenantIdValue) {
      this.loadError.set('Tenant ID not found. Please log in again.');
      return;
    }

    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      return;
    }

    const raw = this.filterForm.getRawValue();
    const filterPayload: StockReportFilter = {
      fromDate: String(raw.fromDate ?? '').trim(),
      toDate: String(raw.toDate ?? '').trim(),
      stockType: raw.stockType && raw.stockType !== 'ALL' ? raw.stockType : null,
      categoryId: raw.categoryId != null ? Number(raw.categoryId) : null,
      subCategoryId: null,
      productId: raw.productId != null ? Number(raw.productId) : null,
      distributorId: raw.distributorId ? String(raw.distributorId).trim() : null,
    };

    this.isLoading.set(true);
    this.loadError.set(null);

    this.apiService
      .create(`StockReport/${tenantIdValue}/GetStockReport`, filterPayload)
      .pipe(
        catchError((err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 405) {
            return this.apiService.list(
              `StockReport/${tenantIdValue}/GetStockReport${this.buildQueryString(filterPayload)}`,
            );
          }
          throw err;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: unknown) => {
          this.isLoading.set(false);
          if (this.isFailureResponse(response)) {
            this.loadError.set(
              this.readResponseMessage(response) || 'Unable to load stock report.',
            );
            return;
          }

          const payload = this.unwrapReportResponse(response);
          this.summary.set(payload.summary);
          this.records.set(payload.records);
          this.pageIndex.set(0);
          this.generatedAt.set(new Date());
        },
        error: (err: unknown) => {
          this.isLoading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.loadError.set(this.extractErrorMessage(err, 'Unable to load stock report.'));
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.pageIndex.set(0);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategoryId.set(null);
    this.filterForm.reset({
      fromDate: this.defaultFromDateInput(),
      toDate: this.defaultToDateInput(),
      stockType: 'ALL',
      categoryId: null,
      productId: null,
      distributorId: null,
    });
    this.pageIndex.set(0);
    this.fetchReport();
  }

  protected hasFilterError(
    controlName: 'fromDate' | 'toDate',
    errorCode?: string,
  ): boolean {
    const control = this.filterForm.controls[controlName];
    if (!control || !control.invalid || !(control.touched || control.dirty)) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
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

  protected openPreview(): void {
    this.printTargetRecord.set(null);
    this.generatedAt.set(new Date());
    this.isPreviewOpen.set(true);
  }

  protected closePreview(): void {
    this.printTargetRecord.set(null);
    this.isPreviewOpen.set(false);
  }

  protected printReport(record?: StockReportRecord): void {
    this.printTargetRecord.set(record ?? null);
    this.generatedAt.set(new Date());
    this.cdr.detectChanges();
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      const previousTitle = typeof document !== 'undefined' ? document.title : '';
      const reportTitle = this.buildReportFileName();
      if (typeof document !== 'undefined') {
        document.title = reportTitle;
        const restoreTitle = () => {
          document.title = previousTitle;
          this.printTargetRecord.set(null);
          this.cdr.detectChanges();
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

  protected downloadExcel(): void {
    const rows = this.filteredRecords();
    if (rows.length === 0) {
      this.actionNotice.set('No stock records available to export.');
      return;
    }

    const now = new Date();
    const formattedTimestamp = new DatePipe('en-US').transform(now, 'medium') ?? now.toISOString();
    const blob = buildStockReportXlsxBlob(rows, this.summary(), formattedTimestamp);
    const filename = `${this.buildReportFileName(now)}.xlsx`;

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    this.actionNotice.set(`Downloaded ${filename} (${rows.length} records).`);
  }

  protected dismissNotice(): void {
    this.actionNotice.set(null);
  }

  protected onEscape(): void {
    if (this.isPreviewOpen()) {
      this.closePreview();
    }
  }

  protected formatQtyUnit(row: StockReportRecord): string {
    const unitParts = [row.unit, row.unitType]
      .map((part) => (part ?? '').trim())
      .filter((part) => part.length > 0);
    return unitParts.length > 0 ? `${row.qty} (${unitParts.join(' ')})` : String(row.qty);
  }

  protected formatStockTypeLabel(stockType: string): string {
    switch (stockType.trim().toUpperCase()) {
      case 'IMPORT':
        return 'Inward';
      case 'EXPORT':
        return 'Outward';
      default:
        return stockType || '—';
    }
  }

  private buildReportFileName(date: Date = new Date()): string {
    const dateStamp = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const timeStamp = `${String(date.getHours()).padStart(2, '0')}-${String(date.getMinutes()).padStart(2, '0')}-${String(date.getSeconds()).padStart(2, '0')}`;
    return `Stock-report-${dateStamp}_${timeStamp}`;
  }

  private defaultFromDateInput(): string {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return this.toDateInput(date);
  }

  private defaultToDateInput(): string {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return this.toDateInput(date);
  }

  private toDateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private buildQueryString(filter: StockReportFilter): string {
    const params = new URLSearchParams();
    params.set('fromDate', filter.fromDate);
    params.set('toDate', filter.toDate);
    if (filter.stockType) {
      params.set('stockType', filter.stockType);
    }
    if (filter.categoryId !== null) {
      params.set('categoryId', String(filter.categoryId));
    }
    if (filter.subCategoryId !== null) {
      params.set('subCategoryId', String(filter.subCategoryId));
    }
    if (filter.productId !== null) {
      params.set('productId', String(filter.productId));
    }
    if (filter.distributorId) {
      params.set('distributorId', filter.distributorId);
    }
    return `?${params.toString()}`;
  }

  private unwrapReportResponse(response: unknown): {
    summary: StockReportSummary;
    records: StockReportRecord[];
  } {
    const root = this.unwrapObject(response);
    const rawSummary = (root['summary'] ?? root['Summary'] ?? {}) as Record<string, unknown>;
    const rawRecords = root['records'] ?? root['Records'];

    const summary: StockReportSummary = {
      totalProducts: Number(rawSummary['totalProducts'] ?? rawSummary['TotalProducts'] ?? 0),
      totalRecords: Number(rawSummary['totalRecords'] ?? rawSummary['TotalRecords'] ?? 0),
      totalImportCount: Number(
        rawSummary['totalImportCount'] ?? rawSummary['TotalImportCount'] ?? 0,
      ),
      totalExportCount: Number(
        rawSummary['totalExportCount'] ?? rawSummary['TotalExportCount'] ?? 0,
      ),
      totalInwardQty: Number(rawSummary['totalInwardQty'] ?? rawSummary['TotalInwardQty'] ?? 0),
      totalOutwardQty: Number(rawSummary['totalOutwardQty'] ?? rawSummary['TotalOutwardQty'] ?? 0),
      totalInwardValue: Number(
        rawSummary['totalInwardValue'] ?? rawSummary['TotalInwardValue'] ?? 0,
      ),
      totalOutwardValue: Number(
        rawSummary['totalOutwardValue'] ?? rawSummary['TotalOutwardValue'] ?? 0,
      ),
      balanceStock: Number(rawSummary['balanceStock'] ?? rawSummary['BalanceStock'] ?? 0),
      totalStockValue: Number(
        rawSummary['totalStockValue'] ?? rawSummary['TotalStockValue'] ?? 0,
      ),
    };

    const records: StockReportRecord[] = Array.isArray(rawRecords)
      ? rawRecords.map((item) => this.normalizeRecord(item as Record<string, unknown>))
      : [];

    return { summary, records };
  }

  private normalizeRecord(r: Record<string, unknown>): StockReportRecord {
    const str = (camel: string, pascal: string): string | null => {
      const val = r[camel] ?? r[pascal];
      return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
    };
    const num = (camel: string, pascal: string): number => {
      const val = Number(r[camel] ?? r[pascal] ?? 0);
      return Number.isFinite(val) ? val : 0;
    };
    const optNum = (camel: string, pascal: string): number | null => {
      const val = r[camel] ?? r[pascal];
      return val != null ? Number(val) : null;
    };

    return {
      id: num('id', 'Id'),
      transactionNo: String(r['transactionNo'] ?? r['TransactionNo'] ?? ''),
      stockType: String(r['stockType'] ?? r['StockType'] ?? '').toUpperCase(),
      transactionDate: String(r['transactionDate'] ?? r['TransactionDate'] ?? ''),
      productId: num('productId', 'ProductId'),
      productCode: str('productCode', 'ProductCode'),
      productName: String(r['productName'] ?? r['ProductName'] ?? ''),
      brandName: str('brandName', 'BrandName'),
      productType: str('productType', 'ProductType'),
      categoryId: optNum('categoryId', 'CategoryId'),
      categoryName: str('categoryName', 'CategoryName'),
      subCategoryId: optNum('subCategoryId', 'SubCategoryId'),
      subCategoryCode: str('subCategoryCode', 'SubCategoryCode'),
      subCategoryName: str('subCategoryName', 'SubCategoryName'),
      distributorId: str('distributorId', 'DistributorId'),
      distributorName: str('distributorName', 'DistributorName'),
      distributorType: str('distributorType', 'DistributorType'),
      fromAddress: str('fromAddress', 'FromAddress'),
      toAddress: str('toAddress', 'ToAddress'),
      qty: num('qty', 'Qty'),
      stockBefore: num('stockBefore', 'StockBefore'),
      stockAfter: num('stockAfter', 'StockAfter'),
      unit: str('unit', 'Unit'),
      unitType: String(r['unitType'] ?? r['UnitType'] ?? ''),
      price: num('price', 'Price'),
      total: num('total', 'Total'),
      balanceStock: num('balanceStock', 'BalanceStock'),
      stockValue: num('stockValue', 'StockValue'),
      remarks: str('remarks', 'Remarks'),
    };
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
