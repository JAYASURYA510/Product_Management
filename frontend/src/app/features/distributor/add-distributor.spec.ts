import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AddDistributor } from './add-distributor';

describe('AddDistributor', () => {
  let httpTesting: HttpTestingController;
  let router: Router;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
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
    paramMap$ = new BehaviorSubject(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [AddDistributor],
      providers: [
        provideRouter([{ path: 'distributor-master', component: AddDistributor }]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable() },
        },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should show error when TenantId is missing', () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(AddDistributor);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tenant ID not found. Please log in again.',
    );
  });

  it('should validate required fields and navigate back to distributor-master after save', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const fixture = TestBed.createComponent(AddDistributor);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    component.onSubmit();
    expect(component.addDistributorForm.invalid).toBe(true);

    component.addDistributorForm.patchValue({
      distributorName: 'Apex Supply',
      mobileNumber: '9876501234',
      distributorType: 'BOTH',
      email: 'contact@apex.com',
      city: 'Bengaluru',
      state: 'KA',
      pincode: '560001',
      address: '100 MG Road',
    });
    component.onSubmit();

    const createReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/CreateDistributor`,
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      distributorName: 'Apex Supply',
      mobileNumber: '9876501234',
      email: 'contact@apex.com',
      address: '100 MG Road',
      city: 'Bengaluru',
      state: 'KA',
      pincode: '560001',
      distributorType: 'BOTH',
      createdBy: 7,
    });
    createReq.flush({
      success: true,
      message: 'Distributor created successfully.',
      data: { distributorId: distId },
    });

    expect(navigateSpy).toHaveBeenCalledWith(['/distributor-master'], {
      state: { notice: 'Distributor created successfully.' },
    });
  });

  it('should load existing distributor and update via UpdateDistributor when route has id', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    paramMap$.next(convertToParamMap({ id: distId }));
    const fixture = TestBed.createComponent(AddDistributor);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const getReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${distId}`,
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      success: true,
      data: {
        distributorId: distId,
        distributorName: 'Alpha Traders',
        mobileNumber: '9876543210',
        email: 'alpha@traders.com',
        address: '12 Anna Salai',
        city: 'Chennai',
        state: 'TN',
        pincode: '600002',
        distributorType: 'SUPPLIER',
        isActive: true,
      },
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Edit Distributor');
    expect(compiled.textContent).toContain('Update Distributor');
    expect(component.addDistributorForm.controls.address.value).toBe('12 Anna Salai');

    component.addDistributorForm.patchValue({
      distributorName: 'Alpha Traders Updated',
      isActive: false,
    });
    component.onSubmit();

    const updateReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/UpdateDistributor/${distId}`,
    );
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual({
      distributorName: 'Alpha Traders Updated',
      mobileNumber: '9876543210',
      email: 'alpha@traders.com',
      address: '12 Anna Salai',
      city: 'Chennai',
      state: 'TN',
      pincode: '600002',
      distributorType: 'SUPPLIER',
      isActive: false,
      updatedBy: 7,
    });
    updateReq.flush({ success: true, message: 'Distributor updated successfully.' });

    expect(navigateSpy).toHaveBeenCalledWith(['/distributor-master'], {
      state: { notice: 'Distributor updated successfully.' },
    });
  });

  it('should link Cancel button back to /distributor-master', () => {
    const fixture = TestBed.createComponent(AddDistributor);
    fixture.detectChanges();

    const cancelLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.add-distributor-cancel',
    );
    expect(cancelLink?.getAttribute('href')).toBe('/distributor-master');
  });
});
