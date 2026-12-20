import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StockInward } from './stock-inward';

describe('StockInward', () => {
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
      imports: [StockInward],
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

  it('should show error when TenantId is missing and omit Recent Session Transactions', () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(StockInward);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Stock Inward');
    expect(compiled.textContent).toContain('Tenant ID not found. Please log in again.');
    expect(compiled.textContent).not.toContain('Recent Session Transactions');
  });

  it('should render Stock Inward page, compute Rupee total, and call Import endpoint', () => {
    const fixture = TestBed.createComponent(StockInward);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('Stock Inward');
    expect(component.availableDistributors().map((d: any) => d.distributorId)).toEqual([supplierId]);

    component.inventoryForm.patchValue({
      productId: 10,
      distributorId: supplierId,
      transactionDate: '2026-12-16',
      qty: 5,
      unit: 1,
      unitType: 'PCS',
      price: 120.5,
      remarks: 'PO-1001',
    });
    fixture.detectChanges();

    expect(component.computedTotal()).toBe(602.5);
    const totalInput = compiled.querySelector<HTMLInputElement>('#inward-total');
    expect(totalInput?.value).toContain('₹');

    component.onSubmit();

    const importReq = httpTesting.expectOne(
      `http://localhost:5050/api/StockTransaction/${tenantId}/Import`,
    );
    expect(importReq.request.method).toBe('POST');
    expect(importReq.request.body).toEqual(
      expect.objectContaining({
        productId: 10,
        distributorId: supplierId,
        qty: 5,
        price: 120.5,
        unit: '1',
        unitType: 'PCS',
        remarks: 'PO-1001',
        createdBy: 7,
      }),
    );
    importReq.flush({
      success: true,
      message: 'Stock imported successfully.',
      data: { id: 1 },
    });
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Stock imported successfully.');
    expect(compiled.textContent).not.toContain('Recent Session Transactions');
  });

  it('should fall back to GetAllDistributors on error and keep GetActiveDistributors items even with default IsActive false', () => {
    const fixture = TestBed.createComponent(StockInward);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    httpTesting
      .expectOne(`http://localhost:5050/api/Product/${tenantId}/GetProducts?isActive=true`)
      .flush([{ id: 10, productName: 'Laptop Pro', productCode: 'LP-10', isActive: true }]);
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`)
      .flush('Error', { status: 404, statusText: 'Not Found' });
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({
        success: true,
        data: [
          { distributorId: supplierId, distributorName: 'Slim Distributor', isActive: true },
          { distributorId: customerId, distributorName: 'Inactive Co', isActive: false },
        ],
      });
    fixture.detectChanges();

    expect(component.availableDistributors()).toEqual([
      {
        distributorId: supplierId,
        distributorName: 'Slim Distributor',
        distributorType: '',
        displayLabel: 'Slim Distributor',
      },
    ]);
  });
});
