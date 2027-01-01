import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { StickerGenerationList } from './sticker-generation-list';

describe('StickerGenerationList', () => {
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
      imports: [StickerGenerationList],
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
    const fixture = TestBed.createComponent(StickerGenerationList);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tenant ID not found. Please log in again.',
    );
  });

  it('should load and display sticker generation records and filter by search query', () => {
    const fixture = TestBed.createComponent(StickerGenerationList);
    fixture.detectChanges();

    const req = httpTesting.expectOne(
      `http://localhost:5050/api/StickerGeneration/${tenantId}/GetStickerGeneration`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      success: true,
      message: 'Sticker generation records retrieved successfully.',
      data: [
        {
          stickerGenerationId: '11111111-aaaa-1111-1111-111111111111',
          fromDistributorId: 'aaaaaaaa-1111-1111-1111-111111111111',
          fromDistributorName: 'Alpha Logistics',
          toDistributorId: 'bbbbbbbb-2222-2222-2222-222222222222',
          toDistributorName: 'Beta Retail Hub',
          stickerCount: 6,
          generationDate: '2026-12-30T00:00:00Z',
          isActive: true,
          createdDate: '2026-12-30T10:15:00Z',
          courierServiceName: 'DTDC',
        },
        {
          stickerGenerationId: '22222222-bbbb-2222-2222-222222222222',
          fromDistributorId: 'cccccccc-3333-3333-3333-333333333333',
          fromDistributorName: 'Gamma Traders',
          toDistributorId: 'dddddddd-4444-4444-4444-444444444444',
          toDistributorName: 'Delta Stores',
          stickerCount: 12,
          generationDate: '2026-12-31T00:00:00Z',
          isActive: false,
          createdDate: '2026-12-31T08:30:00Z',
          courierServiceName: 'Blue Dart',
        },
      ],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('tbody tr').length).toBe(2);
    expect(compiled.textContent).toContain('Alpha Logistics');
    expect(compiled.textContent).toContain('Beta Retail Hub');
    expect(compiled.textContent).toContain('DTDC');
    expect(compiled.textContent).toContain('Gamma Traders');
    expect(compiled.textContent).toContain('Delta Stores');
    expect(compiled.textContent).toContain('Blue Dart');
    expect(compiled.textContent).toContain('Active');
    expect(compiled.textContent).toContain('Inactive');

    const searchInput = compiled.querySelector('#sticker-list-search-input') as HTMLInputElement;
    searchInput.value = 'blue dart';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tbody tr').length).toBe(1);
    expect(compiled.textContent).toContain('Gamma Traders');
    expect(compiled.textContent).not.toContain('Alpha Logistics');
  });

  it('should resolve missing From and To company names from nested objects or GetAllDistributors', () => {
    const fromId = 'aaaaaaaa-1111-1111-1111-111111111111';
    const toId = 'bbbbbbbb-2222-2222-2222-222222222222';
    const fixture = TestBed.createComponent(StickerGenerationList);
    fixture.detectChanges();

    httpTesting
      .expectOne(`http://localhost:5050/api/StickerGeneration/${tenantId}/GetStickerGeneration`)
      .flush({
        success: true,
        data: [
          {
            stickerGenerationId: '11111111-aaaa-1111-1111-111111111111',
            fromDistributorId: fromId,
            toDistributorId: toId,
            stickerCount: 4,
            generationDate: '2026-12-30T00:00:00Z',
            isActive: true,
            createdDate: '2026-12-30T10:15:00Z',
            courierServiceName: 'DTDC',
          },
          {
            stickerGenerationId: '22222222-bbbb-2222-2222-222222222222',
            fromDistributorId: 'cccccccc-3333-3333-3333-333333333333',
            fromDistributor: { distributorName: 'Nested From Co' },
            toDistributorId: 'dddddddd-4444-4444-4444-444444444444',
            toDistributor: { distributorName: 'Nested To Co' },
            stickerCount: 8,
            generationDate: '2026-12-31T00:00:00Z',
            isActive: true,
            createdDate: '2026-12-31T09:00:00Z',
            courierServiceName: 'Blue Dart',
          },
        ],
      });

    httpTesting
      .expectOne(`http://localhost:5050/api/Distributor/${tenantId}/GetAllDistributors`)
      .flush({
        success: true,
        data: [
          { distributorId: fromId.toUpperCase(), distributorName: 'Resolved From Corp' },
          { distributorId: toId, distributorName: 'Resolved To Corp' },
        ],
      });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Resolved From Corp');
    expect(compiled.textContent).toContain('Resolved To Corp');
    expect(compiled.textContent).toContain('Nested From Co');
    expect(compiled.textContent).toContain('Nested To Co');

    const searchInput = compiled.querySelector('#sticker-list-search-input') as HTMLInputElement;
    searchInput.value = 'resolved from';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tbody tr').length).toBe(1);
    expect(compiled.textContent).toContain('Resolved From Corp');
  });

  it('should display error message when API returns an error', () => {
    const fixture = TestBed.createComponent(StickerGenerationList);
    fixture.detectChanges();

    httpTesting
      .expectOne(`http://localhost:5050/api/StickerGeneration/${tenantId}/GetStickerGeneration`)
      .flush(
        { success: false, message: 'Failed to fetch sticker records.' },
        { status: 500, statusText: 'Server Error' },
      );
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Failed to fetch sticker records.',
    );
  });
});
