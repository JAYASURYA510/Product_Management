import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Distributor } from './distributor';

describe('Distributor', () => {
  let httpTesting: HttpTestingController;
  const tenantId = '11111111-2222-3333-4444-555555555555';
  const distId1 = 'aaaaaaaa-1111-2222-3333-444444444441';
  const distId2 = 'aaaaaaaa-1111-2222-3333-444444444442';

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 7, username: 'admin', email: null, role: 'Admin', tenantId }),
    );

    await TestBed.configureTestingModule({
      imports: [Distributor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should show error when TenantId is missing and skip API call', () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(Distributor);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Tenant ID not found. Please log in again.');
  });

  it('should load, filter, and paginate distributors from GetAllDistributors', () => {
    const fixture = TestBed.createComponent(Distributor);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const req = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      success: true,
      data: [
        {
          distributorId: distId1,
          distributorName: 'Alpha Traders',
          mobileNumber: '9876543210',
          email: 'alpha@traders.com',
          city: 'Chennai',
          state: 'TN',
          distributorType: 'SUPPLIER',
          isActive: true,
        },
        {
          distributorId: distId2,
          distributorName: 'Beta Retail',
          mobileNumber: '9123456789',
          email: 'beta@retail.com',
          city: 'Austin',
          state: 'TX',
          distributorType: 'CUSTOMER',
          isActive: false,
        },
      ],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Alpha Traders');
    expect(compiled.textContent).toContain('Beta Retail');
    expect(compiled.querySelector('.custom-paginator .page-info')?.textContent?.trim()).toBe('1–2 of 2');

    component.onTypeFilterChange('CUSTOMER');
    fixture.detectChanges();
    expect(compiled.textContent).not.toContain('Alpha Traders');
    expect(compiled.textContent).toContain('Beta Retail');

    component.onTypeFilterChange('ALL');
    component.onStatusFilterChange('active');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Alpha Traders');
    expect(compiled.textContent).not.toContain('Beta Retail');
  });

  it('should link Add and Edit actions to /distributor-master/add and /distributor-master/edit/:id', () => {
    const fixture = TestBed.createComponent(Distributor);
    fixture.detectChanges();

    const row = {
      distributorId: distId1,
      distributorName: 'Alpha Traders',
      mobileNumber: '9876543210',
      email: 'alpha@traders.com',
      city: 'Chennai',
      state: 'TN',
      distributorType: 'SUPPLIER',
      isActive: true,
    };

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({ success: true, data: [row] });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const addLink = compiled.querySelector<HTMLAnchorElement>('a.distributor-add-btn');
    const editLink = compiled.querySelector<HTMLAnchorElement>('a.pm-action-btn--edit');
    expect(addLink?.getAttribute('href')).toBe('/distributor-master/add');
    expect(editLink?.getAttribute('href')).toBe(`/distributor-master/edit/${distId1}`);
  });

  it('should view details and deactivate a distributor via DeactivateDistributor', () => {
    const fixture = TestBed.createComponent(Distributor);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const row = {
      distributorId: distId1,
      distributorName: 'Alpha Traders',
      mobileNumber: '9876543210',
      email: 'alpha@traders.com',
      city: 'Chennai',
      state: 'TN',
      distributorType: 'SUPPLIER',
      isActive: true,
    };

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({ success: true, data: [row] });
    fixture.detectChanges();

    component.openViewModal(row);
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${distId1}`)
      .flush({
        success: true,
        data: { ...row, address: '12 Anna Salai', pincode: '600002', createdDate: '2026-12-01T10:00:00Z' },
      });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('12 Anna Salai');
    component.closeViewModal();
    fixture.detectChanges();

    component.openDeleteModal(row);
    fixture.detectChanges();
    component.confirmDelete();

    const delReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/DeactivateDistributor/${distId1}/7`,
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ success: true, message: 'Distributor deactivated successfully.' });

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({ success: true, data: [{ ...row, isActive: false }] });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Distributor deactivated successfully.');
  });
});
