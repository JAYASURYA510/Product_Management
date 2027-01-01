import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StickerGenaration } from './sticker-genaration';

describe('StickerGenaration', () => {
  let httpTesting: HttpTestingController;
  const tenantId = '11111111-2222-3333-4444-555555555555';
  const fromId = 'aaaaaaaa-1111-1111-1111-111111111111';
  const toId = 'bbbbbbbb-2222-2222-2222-222222222222';

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 7, username: 'admin', email: null, role: 'Admin', tenantId }),
    );

    await TestBed.configureTestingModule({
      imports: [StickerGenaration],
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
    const fixture = TestBed.createComponent(StickerGenaration);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tenant ID not found. Please log in again.',
    );
  });

  it('should load active companies, display selected From/To addresses and contacts, and print N stickers', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => { });
    const fixture = TestBed.createComponent(StickerGenaration);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    const activeReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`,
    );
    expect(activeReq.request.method).toBe('GET');
    activeReq.flush({
      success: true,
      data: [
        {
          distributorId: fromId,
          distributorName: 'Alpha Logistics Pvt Ltd',
          mobileNumber: '9876543210',
          email: 'from@alpha.com',
          city: 'Chennai',
          state: 'Tamil Nadu',
          distributorType: 'SUPPLIER',
          isActive: true,
        },
        {
          distributorId: toId,
          distributorName: 'Beta Retail Hub',
          mobileNumber: '9123456780',
          email: 'to@beta.com',
          city: 'Bengaluru',
          state: 'Karnataka',
          distributorType: 'CUSTOMER',
          isActive: true,
        },
      ],
    });
    fixture.detectChanges();

    expect(component.companies().map((c: { displayLabel: string }) => c.displayLabel)).toEqual([
      'Alpha Logistics Pvt Ltd (Supplier)',
      'Beta Retail Hub (Customer)',
    ]);

    component.stickerForm.controls.fromDistributorId.setValue(fromId);
    expect(component.toCompanies().map((c: { distributorId: string }) => c.distributorId)).toEqual([
      toId,
    ]);

    component.stickerForm.controls.toDistributorId.setValue(fromId);
    expect(component.stickerForm.controls.toDistributorId.value).toBeNull();

    component.stickerForm.patchValue({
      fromDistributorId: fromId,
      toDistributorId: toId,
      stickerCount: 2,
      courierServiceName: 'DTDC',
    });

    const fromDetailReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${fromId}`,
    );
    fromDetailReq.flush({
      success: true,
      data: {
        distributorId: fromId,
        distributorName: 'Alpha Logistics Pvt Ltd',
        mobileNumber: '9876543210',
        email: 'from@alpha.com',
        address: '12 Industrial Estate',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600001',
        distributorType: 'SUPPLIER',
        isActive: true,
      },
    });

    const toDetailReq = httpTesting.expectOne(
      `http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${toId}`,
    );
    toDetailReq.flush({
      success: true,
      data: {
        distributorId: toId,
        distributorName: 'Beta Retail Hub',
        mobileNumber: '9123456780',
        email: 'to@beta.com',
        address: '88 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
        distributorType: 'CUSTOMER',
        isActive: true,
      },
    });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const printOnly = compiled.querySelector('.sticker-print-only');
    expect(printOnly?.querySelectorAll('.sticker-sheet-item').length).toBe(2);
    expect(printOnly?.textContent).toContain('Alpha Logistics Pvt Ltd');
    expect(printOnly?.textContent).toContain('12 Industrial Estate');
    expect(printOnly?.textContent).toContain('Chennai, Tamil Nadu - 600001');
    expect(printOnly?.textContent).toContain('9876543210');
    expect(printOnly?.textContent).not.toContain('from@alpha.com');
    expect(printOnly?.textContent).toContain('Beta Retail Hub');
    expect(printOnly?.textContent).toContain('88 MG Road');
    expect(printOnly?.textContent).toContain('Bengaluru, Karnataka - 560001');
    expect(printOnly?.textContent).toContain('9123456780');
    expect(printOnly?.textContent).not.toContain('to@beta.com');
    expect(printOnly?.textContent).toContain('From:');
    expect(printOnly?.textContent).toContain('To:');
    expect(printOnly?.textContent).toContain('Box No.');
    expect(printOnly?.textContent).toContain('1 / 2');
    expect(printOnly?.textContent).toContain('Courier:');
    expect(printOnly?.textContent).toContain('DTDC');
    expect(printOnly?.querySelectorAll('img').length).toBe(0);
    expect(printOnly?.textContent).not.toContain('Date:');
    expect(printOnly?.textContent).not.toContain('Sticker 1 of');

    const countInput = compiled.querySelector('#sticker-count') as HTMLInputElement | null;
    expect(countInput?.type).toBe('text');
    expect(countInput?.getAttribute('inputmode')).toBe('numeric');
    if (countInput) {
      countInput.value = '7abc';
      countInput.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    expect(countInput?.value).toBe('7');
    expect(component.stickerForm.controls.stickerCount.value).toBe('7');

    const pages = printOnly?.querySelectorAll('.sticker-page');
    expect(pages?.length).toBe(2);
    expect(pages?.[0].querySelectorAll('.sticker-sheet-item').length).toBe(4);
    expect(pages?.[1].querySelectorAll('.sticker-sheet-item').length).toBe(3);
    expect(compiled.querySelector('.sticker-footer')).toBeFalsy();
    expect(compiled.querySelector('.sticker-print-modal')).toBeFalsy();

    const headerPrintBtn = compiled.querySelector('.sticker-header-actions .sticker-print-btn') as HTMLButtonElement | null;
    expect(headerPrintBtn).toBeTruthy();
    headerPrintBtn?.click();

    const saveReq = httpTesting.expectOne(
      `http://localhost:5050/api/StickerGeneration/${tenantId}/SaveStickerGeneration`,
    );
    expect(saveReq.request.method).toBe('POST');
    expect(saveReq.request.body).toEqual(
      expect.objectContaining({
        fromDistributorId: fromId,
        toDistributorId: toId,
        stickerCount: 7,
        createdBy: 7,
        courierServiceName: 'DTDC',
      }),
    );
    expect(saveReq.request.body.generationDate).toBeTruthy();
    expect(printSpy).not.toHaveBeenCalled();

    saveReq.flush({
      success: true,
      message: 'Stickers generated successfully.',
      data: {
        stickerGenerationId: 'cccccccc-3333-3333-3333-333333333333',
      },
    });
    fixture.detectChanges();

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.title).toMatch(/^Sticker-generation-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);
    expect(compiled.textContent).toContain('Stickers generated successfully.');

    printSpy.mockRestore();
  });

  it('should post on Save without printing and show error without printing on API failure', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => { });
    const fixture = TestBed.createComponent(StickerGenaration);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`)
      .flush({
        success: true,
        data: [
          {
            distributorId: fromId,
            distributorName: 'Alpha Logistics Pvt Ltd',
            mobileNumber: '9876543210',
            distributorType: 'SUPPLIER',
            isActive: true,
          },
          {
            distributorId: toId,
            distributorName: 'Beta Retail Hub',
            mobileNumber: '9123456780',
            distributorType: 'CUSTOMER',
            isActive: true,
          },
        ],
      });

    component.stickerForm.patchValue({
      fromDistributorId: fromId,
      toDistributorId: toId,
      stickerCount: 3,
      courierServiceName: 'Blue Dart',
    });

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${fromId}`)
      .flush({ success: true, data: { distributorId: fromId, distributorName: 'Alpha Logistics Pvt Ltd', isActive: true } });
    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetDistributorById/${toId}`)
      .flush({ success: true, data: { distributorId: toId, distributorName: 'Beta Retail Hub', isActive: true } });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const saveBtn = compiled.querySelector('.sticker-header-actions .sticker-save-btn') as HTMLButtonElement | null;
    expect(saveBtn).toBeTruthy();
    saveBtn?.click();

    const saveReq = httpTesting.expectOne(
      `http://localhost:5050/api/StickerGeneration/${tenantId}/SaveStickerGeneration`,
    );
    expect(saveReq.request.method).toBe('POST');
    expect(saveReq.request.body).toEqual(
      expect.objectContaining({
        fromDistributorId: fromId,
        toDistributorId: toId,
        stickerCount: 3,
        createdBy: 7,
        courierServiceName: 'Blue Dart',
      }),
    );
    saveReq.flush({ success: true, message: 'Stickers generated successfully.' });
    fixture.detectChanges();

    expect(printSpy).not.toHaveBeenCalled();
    expect(compiled.textContent).toContain('Stickers generated successfully.');

    const printBtn = compiled.querySelector('.sticker-header-actions .sticker-print-btn') as HTMLButtonElement | null;
    printBtn?.click();

    httpTesting
      .expectOne(`http://localhost:5050/api/StickerGeneration/${tenantId}/SaveStickerGeneration`)
      .flush(
        { success: false, message: 'Invalid, inactive, or unauthorized distributor selection.' },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(printSpy).not.toHaveBeenCalled();
    expect(compiled.textContent).toContain('Invalid, inactive, or unauthorized distributor selection.');

    printSpy.mockRestore();
  });

  it('should fall back to GetAllDistributors when GetActiveDistributors returns empty like StockOutward', () => {
    const fixture = TestBed.createComponent(StickerGenaration);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetActiveDistributors`)
      .flush({ success: true, data: [] });

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({
        success: true,
        data: [
          {
            distributorId: fromId,
            distributorName: 'Alpha Logistics Pvt Ltd',
            mobileNumber: '9876543210',
            distributorType: 'SUPPLIER',
            isActive: true,
          },
          {
            distributorId: toId,
            distributorName: 'Inactive Hub',
            mobileNumber: '9000000000',
            distributorType: 'CUSTOMER',
            isActive: false,
          },
        ],
      });

    fixture.detectChanges();
    expect(component.companies().map((c: { distributorName: string }) => c.distributorName)).toEqual([
      'Alpha Logistics Pvt Ltd',
    ]);
  });
});
