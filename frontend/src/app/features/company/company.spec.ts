import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Company } from './company';

describe('Company', () => {
  let httpTesting: HttpTestingController;
  const tenantId = '11111111-2222-3333-4444-555555555555';

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 7, username: 'admin', email: null, role: 'Admin', tenantId }),
    );

    await TestBed.configureTestingModule({
      imports: [Company],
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
    const fixture = TestBed.createComponent(Company);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Tenant ID not found. Please log in again.');
  });

  it('should save a new company via SaveCompany when GetCompanies returns no data for TenantId', () => {
    const fixture = TestBed.createComponent(Company);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const getReq = httpTesting.expectOne(
      `http://localhost:5050/api/CompanyDetails/${tenantId}/GetCompanies`,
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush([]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Save Company');
    expect(compiled.textContent).toContain('Set up your tenant company profile');

    // Empty companyName fails validation
    component.onSubmit();
    fixture.detectChanges();
    expect(component.companyForm.invalid).toBe(true);

    component.companyForm.setValue({
      companyName: 'Acme Corp',
      phoneNo: '9876543210',
      email: 'info@acme.com',
      addressLine1: '123 Market St',
      addressLine2: 'Suite 400',
      city: 'Austin',
      state: 'TX',
    });
    component.onSubmit();

    const saveReq = httpTesting.expectOne(
      `http://localhost:5050/api/CompanyDetails/${tenantId}/SaveCompany`,
    );
    expect(saveReq.request.method).toBe('POST');
    expect(saveReq.request.body).toEqual({
      companyName: 'Acme Corp',
      phoneNo: '9876543210',
      email: 'info@acme.com',
      addressLine1: '123 Market St',
      addressLine2: 'Suite 400',
      city: 'Austin',
      state: 'TX',
      createdBy: 7,
    });
    saveReq.flush({
      id: 12,
      tenantId,
      ...saveReq.request.body,
      createdDate: '2026-12-12T15:00:00Z',
      updatedBy: null,
      updatedDate: null,
    });
    fixture.detectChanges();

    expect(component.existingCompanyId()).toBe(12);
    expect(compiled.textContent).toContain('Update Company');
    expect(compiled.textContent).toContain('Company details saved successfully.');
  });

  it('should prefill form and update existing company via UpdateCompany when data exists for TenantId', () => {
    const fixture = TestBed.createComponent(Company);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const getReq = httpTesting.expectOne(
      `http://localhost:5050/api/CompanyDetails/${tenantId}/GetCompanies`,
    );
    getReq.flush([
      {
        id: 21,
        tenantId,
        companyName: 'Existing Co',
        phoneNo: '1112223333',
        email: 'hello@existing.co',
        addressLine1: '50 Main Rd',
        addressLine2: null,
        city: 'Denver',
        state: 'CO',
        createdBy: 7,
        createdDate: '2026-12-01T10:00:00Z',
        updatedBy: null,
        updatedDate: null,
      },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Update Company');
    expect(compiled.textContent).toContain('View and update your tenant company profile');
    expect(component.companyForm.controls.companyName.value).toBe('Existing Co');

    component.companyForm.patchValue({
      companyName: 'Existing Co Updated',
      city: 'Boulder',
    });
    component.onSubmit();

    const updateReq = httpTesting.expectOne(
      `http://localhost:5050/api/CompanyDetails/${tenantId}/UpdateCompany/21`,
    );
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual({
      companyName: 'Existing Co Updated',
      phoneNo: '1112223333',
      email: 'hello@existing.co',
      addressLine1: '50 Main Rd',
      addressLine2: null,
      city: 'Boulder',
      state: 'CO',
      updatedBy: 7,
    });
    updateReq.flush({
      id: 21,
      tenantId,
      ...updateReq.request.body,
      createdBy: 7,
      createdDate: '2026-12-01T10:00:00Z',
      updatedDate: '2026-12-12T15:10:00Z',
    });
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Company details updated successfully.');
  });
});
