import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StockReport } from './stock-report';
import { buildStockReportXlsxBytes } from './stock-report-export';

describe('StockReport', () => {
  let httpTesting: HttpTestingController;
  const tenantId = '11111111-2222-3333-4444-555555555555';
  const distId = 'aaaaaaaa-1111-2222-3333-444444444441';

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 7, username: 'admin', email: null, role: 'Admin', tenantId }),
    );

    await TestBed.configureTestingModule({
      imports: [StockReport],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  function flushLookups(): void {
    httpTesting
      .expectOne(`http://localhost:5050/api/Product/${tenantId}/GetCategories?isActive=true`)
      .flush([{ id: 1, categoryName: 'Electronics' }]);
    httpTesting
      .expectOne(`http://localhost:5050/api/Product/${tenantId}/GetProducts?isActive=true`)
      .flush([{ id: 10, productName: 'Business Laptop', categoryId: 1, subCategoryId: 2 }]);
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`)
      .flush({
        success: true,
        data: [{ distributorId: distId, distributorName: 'Apex Tech Suppliers' }],
      });
  }

  const sampleResponse = {
    success: true,
    data: {
      summary: {
        totalProducts: 1,
        totalRecords: 1,
        totalImportCount: 1,
        totalExportCount: 0,
        totalInwardQty: 5,
        totalOutwardQty: 0,
        totalInwardValue: 272500,
        totalOutwardValue: 0,
        balanceStock: 28,
        totalStockValue: 1526000,
      },
      records: [
        {
          id: 1,
          transactionNo: 'TXN-001',
          stockType: 'IMPORT',
          transactionDate: '2026-12-18T10:00:00Z',
          productId: 10,
          productCode: 'EL-LP-101',
          productName: 'Business Laptop',
          brandName: 'Dell',
          productType: 'Goods',
          categoryId: 1,
          categoryName: 'Electronics',
          subCategoryId: 2,
          subCategoryCode: 'CMP',
          subCategoryName: 'Computers',
          distributorId: distId,
          distributorName: 'Apex Tech Suppliers',
          distributorType: 'SUPPLIER',
          fromAddress: 'Chennai, TN',
          toAddress: 'Bengaluru, KA',
          qty: 5,
          stockBefore: 23,
          stockAfter: 28,
          unit: '1',
          unitType: 'PCS',
          price: 54500,
          total: 272500,
          balanceStock: 28,
          stockValue: 1526000,
          remarks: 'Initial stock',
        },
      ],
    },
  };

  it('should show error when TenantId is missing and skip API calls', () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(StockReport);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tenant ID not found. Please log in again.',
    );
  });

  it('should fetch stock report via CommanService, use Bootstrap btn classes, and omit Code, Status, and Last Activity columns', () => {
    const fixture = TestBed.createComponent(StockReport);
    fixture.detectChanges();
    flushLookups();

    const reportReq = httpTesting.expectOne(
      `http://localhost:5050/api/StockReport/${tenantId}/GetStockReport`,
    );
    expect(reportReq.request.method).toBe('POST');
    reportReq.flush(sampleResponse);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Stock Report');
    expect(compiled.textContent).toContain('Business Laptop');
    expect(compiled.textContent).toContain('Inward');
    expect(compiled.textContent).toContain('₹1,526,000');
    expect(compiled.textContent).not.toContain('₹1,526,000.00');

    const mainTable = compiled.querySelector('table[aria-label="Stock Report table"]');
    expect(mainTable?.textContent).not.toContain('TXN-001');
    expect(mainTable?.textContent).not.toContain('Computers');
    expect(mainTable?.textContent).not.toContain('Chennai, TN');
    expect(mainTable?.querySelector('.pm-badge')).toBeFalsy();

    const headers = Array.from(compiled.querySelectorAll('table[aria-label="Stock Report table"] th')).map(
      (th) => th.textContent?.trim(),
    );
    expect(headers).toContain('Actions');
    expect(headers).not.toContain('Transaction');
    expect(headers).not.toContain('Code');
    expect(headers).not.toContain('Status');
    expect(headers).not.toContain('Last Activity');
    expect(compiled.querySelectorAll('.stock-summary-sub').length).toBe(0);
    expect(compiled.querySelector('#report-subcategory')).toBeFalsy();
    expect(compiled.querySelectorAll('button.btn').length).toBeGreaterThanOrEqual(5);
    expect(compiled.querySelector('.stock-report-header-actions .stock-btn-icon')).toBeTruthy();
    expect(mainTable?.querySelector('button.pm-action-btn--print svg')).toBeTruthy();
    expect(compiled.querySelector('form.stock-report-filter-form.pm-filters-bar')).toBeTruthy();
    expect(compiled.querySelector('#report-search')).toBeTruthy();
  });

  it('should fall back to GET on 405 and filter dependent dropdowns when applying filters', () => {
    const fixture = TestBed.createComponent(StockReport);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushLookups();

    httpTesting
      .expectOne(`http://localhost:5050/api/StockReport/${tenantId}/GetStockReport`)
      .flush('Method Not Allowed', { status: 405, statusText: 'Method Not Allowed' });
    const getReq = httpTesting.expectOne((req) =>
      req.url.startsWith(`http://localhost:5050/api/StockReport/${tenantId}/GetStockReport?`),
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush(sampleResponse);
    fixture.detectChanges();

    component.filterForm.patchValue({
      categoryId: 1,
      productId: 10,
      stockType: 'IMPORT',
    });
    component.onApplyFilters();

    const filteredReq = httpTesting.expectOne(
      `http://localhost:5050/api/StockReport/${tenantId}/GetStockReport`,
    );
    expect(filteredReq.request.body).toEqual(
      expect.objectContaining({
        categoryId: 1,
        productId: 10,
        stockType: 'IMPORT',
      }),
    );
    filteredReq.flush(sampleResponse);
    fixture.detectChanges();
  });

  it('should open preview modal, invoke window.print, and export valid xlsx bytes', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => { });
    const fixture = TestBed.createComponent(StockReport);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushLookups();

    httpTesting
      .expectOne(`http://localhost:5050/api/StockReport/${tenantId}/GetStockReport`)
      .flush(sampleResponse);
    fixture.detectChanges();

    component.openPreview();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const previewModal = compiled.querySelector('.stock-preview-modal');
    expect(previewModal).toBeTruthy();
    expect(previewModal?.textContent).not.toContain('From:');
    expect(previewModal?.textContent).not.toContain('To:');
    expect(previewModal?.textContent).not.toContain('From Location:');
    expect(previewModal?.textContent).not.toContain('To Location:');
    expect(previewModal?.querySelector('.report-sheet-date')?.textContent).toContain('Date:');
    expect(previewModal?.textContent).toContain('TOTAL');
    expect(previewModal?.textContent).not.toContain('Generated:');
    expect(previewModal?.textContent).not.toContain('Products:');
    expect(previewModal?.textContent).not.toContain('TXN-001');

    component.printReport();
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.title).toMatch(/^Stock-report-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);
    const fullPrintSheet = compiled.querySelector('.stock-report-print-only');
    expect(fullPrintSheet?.textContent).not.toContain('From:');
    expect(fullPrintSheet?.textContent).not.toContain('To:');
    expect(fullPrintSheet?.textContent).not.toContain('From Location:');
    expect(fullPrintSheet?.textContent).not.toContain('To Location:');
    expect(fullPrintSheet?.querySelector('.report-sheet-date')?.textContent).toContain('Date:');

    const secondRecord = {
      ...sampleResponse.data.records[0],
      id: 2,
      transactionNo: 'TXN-002',
      stockType: 'EXPORT',
      productName: 'Office Desk',
      fromAddress: 'Pune, MH',
      toAddress: 'Mumbai, MH',
      qty: 2,
      total: 15000,
    };
    component.records.set([sampleResponse.data.records[0], secondRecord]);
    fixture.detectChanges();

    const rowPrintButtons = compiled.querySelectorAll(
      'table[aria-label="Stock Report table"] button.pm-action-btn--print',
    );
    expect(rowPrintButtons.length).toBe(2);
    (rowPrintButtons[1] as HTMLButtonElement).click();
    expect(printSpy).toHaveBeenCalledTimes(2);

    const printSheet = compiled.querySelector('.stock-report-print-only');
    expect(printSheet?.querySelectorAll('tbody tr').length).toBe(1);
    expect(printSheet?.querySelector('.report-sheet-date')?.textContent).toContain('Date:');
    expect(printSheet?.querySelector('.report-sheet-date')?.textContent).toContain('Dec 18, 2026');
    expect(printSheet?.textContent).toContain('Office Desk');
    expect(printSheet?.textContent).not.toContain('Business Laptop');
    expect(printSheet?.querySelector('tfoot')).toBeFalsy();
    expect(printSheet?.textContent).toContain('From Location:');
    expect(printSheet?.textContent).toContain('Pune, MH');
    expect(printSheet?.textContent).toContain('To Location:');
    expect(printSheet?.textContent).toContain('Mumbai, MH');

    const bytes = buildStockReportXlsxBytes(
      component.records(),
      component.summary(),
      'Dec 20, 2026',
    );
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toContain('TXN-001');
    expect(decoded).toContain('Business Laptop');

    printSpy.mockRestore();
  });
});
