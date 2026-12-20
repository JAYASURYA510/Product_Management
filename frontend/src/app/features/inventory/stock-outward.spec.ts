import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StockOutward } from './stock-outward';

describe('StockOutward', () => {
  let httpTesting: HttpTestingController;
  const tenantId = '11111111-2222-3333-4444-555555555555';
  const supplierId = 'aaaaaaaa-1111-2222-3333-444444444441';
  const customerId = 'aaaaaaaa-1111-2222-3333-444444444442';

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
         JSON.stringify({ id: 7, username: 'admin', email: null, role: 'Admin', tenantId }),
    );

    await TestBed.configureTestingModule({
      imports: [StockOutward],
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
      .expectOne(`http://localhost:5050/api/Product/${tenantId}/GetProducts?isActive=true`)
      .flush([{ id: 10, productName: 'Laptop Pro', productCode: 'LP-10', isActive: true }]);
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`)
      .flush({
        success: true,
        data: [
          {
            distributorId: supplierId,
            distributorName: 'Alpha Suppliers',
            distributorType: 'SUPPLIER',
            isActive: true,
          },
          {
            distributorId: customerId,
            distributorName: 'Beta Retail',
            distributorType: 'CUSTOMER',
            isActive: true,
          },
        ],
      });
  }

  it('should render Stock Outward heading without Recent Session Transactions section', () => {
    const fixture = TestBed.createComponent(StockOutward);
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Stock Outward');
    expect(compiled.textContent).not.toContain('Recent Session Transactions');
  });

  it('should filter customer distributors, format Rupee total, and call Export endpoint', () => {
    const fixture = TestBed.createComponent(StockOutward);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.availableDistributors().map((d: any) => d.distributorId)).toEqual([customerId]);

    component.inventoryForm.patchValue({
      productId: 10,
      distributorId: customerId,
      transactionDate: '2026-12-16',
      qty: 2,
      unit: 1,
      unitType: 'PCS',
      price: 150,
      remarks: 'SO-2002',
    });
    fixture.detectChanges();

    expect(component.computedTotal()).toBe(300);
    expect(compiled.querySelector<HTMLInputElement>('#outward-total')?.value).toContain('₹');

    component.onSubmit();

    const exportReq = httpTesting.expectOne(
      `http://localhost:5050/api/StockTransaction/${tenantId}/Export`,
    );
    expect(exportReq.request.method).toBe('POST');
    expect(exportReq.request.body).toEqual(
      expect.objectContaining({
        productId: 10,
        distributorId: customerId,
        qty: 2,
        price: 150,
        createdBy: 7,
      }),
    );
    exportReq.flush({
      success: true,
      message: 'Stock exported successfully.',
      data: { id: 2 },
    });
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Stock exported successfully.');
    expect(compiled.textContent).not.toContain('Recent Session Transactions');
  });
});
