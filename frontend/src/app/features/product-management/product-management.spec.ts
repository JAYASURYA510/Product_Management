import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProductManagement } from './product-management';

describe('ProductManagement', () => {
  let httpTesting: HttpTestingController;

  const mockCategories = [
    {
      id: 1,
      categoryName: 'Electronics',
      description: 'Devices',
      displayOrder: 1,
      isActive: true,
      createdBy: 1,
      createdDate: '2026-01-10T09:00:00Z',
      updatedBy: null,
      updatedDate: null,
    },
    {
      id: 2,
      categoryName: 'Office Supplies',
      description: 'Stationery',
      displayOrder: 2,
      isActive: true,
      createdBy: 1,
      createdDate: '2026-01-11T09:00:00Z',
      updatedBy: null,
      updatedDate: null,
    },
  ];

  const mockProducts = [
    {
      id: 10,
      productName: 'Mechanical Keyboard',
      productCode: 'PRD-010',
      description: 'Tactile',
      categoryId: 1,
      categoryName: 'Electronics',
      subCategoryId: 5,
      subCategoryName: 'Keyboards',
      brandName: 'KeyTech',
      productType: 'Hardware',
      isActive: true,
      createdBy: 1,
      createdDate: '2026-01-12T09:00:00Z',
      updatedBy: null,
      updatedDate: null,
    },
  ];

  function flushInitialLoads(): void {
    httpTesting
      .match('http://localhost:5050/api/Product/GetCategories?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockCategories));
    httpTesting
      .match('http://localhost:5050/api/Product/GetProducts?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockProducts));
  }

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 1, username: 'admin', email: null, role: 'Admin' }),
    );

    await TestBed.configureTestingModule({
      imports: [ProductManagement],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should render all four tabs and load data via CommanService API endpoints', () => {
    const fixture = TestBed.createComponent(ProductManagement);
    fixture.detectChanges();
    flushInitialLoads();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const tabButtons = Array.from(compiled.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabButtons.map((b) => b.textContent?.trim())).toEqual([
      'Category Master',
      'Sub Category Master',
      'Product Master',
      'Product Stock',
    ]);
    expect(compiled.textContent).toContain('Electronics');

    // Switch to Product Stock tab
    tabButtons[3].click();
    fixture.detectChanges();

    const stocksReq = httpTesting.expectOne(
      'http://localhost:5050/api/Product/GetProductStocks?isActive=true&includeAll=false',
    );
    stocksReq.flush([
      {
        id: 100,
        productId: 10,
        productName: 'Mechanical Keyboard',
        productCode: 'PRD-010',
        qty: 3,
        unit: 'pcs',
        price: 50,
        total: 150,
        remarks: 'Initial stock',
        isActive: true,
        createdBy: 1,
        createdDate: '2026-01-13T09:00:00Z',
        updatedBy: null,
        updatedDate: null,
      },
    ]);
    fixture.detectChanges();

    expect(compiled.querySelector('table[aria-label="Product Stock table"]')).toBeTruthy();
    expect(compiled.textContent).toContain('Mechanical Keyboard');
    expect(compiled.textContent).toContain('$150.00');
  });

  it('should create, view, edit (with editable isActive), and soft-delete a Category via API', () => {
    const fixture = TestBed.createComponent(ProductManagement);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushInitialLoads();
    fixture.detectChanges();

    // Open Add modal & check validation
    component.openAddModal();
    fixture.detectChanges();
    component.onSaveForm();
    expect(component.categoryForm.invalid).toBe(true);

    // Create category with explicit isActive = false
    component.categoryForm.setValue({
      categoryName: 'Furniture',
      description: 'Office desks',
      displayOrder: 3,
      isActive: false,
    });
    component.onSaveForm();

    const createReq = httpTesting.expectOne('http://localhost:5050/api/Product/SaveCategory');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      tenantId: null,
      categoryName: 'Furniture',
      description: 'Office desks',
      displayOrder: 3,
      isActive: false,
      createdBy: 1,
    });
    createReq.flush({
      id: 3,
      categoryName: 'Furniture',
      description: 'Office desks',
      displayOrder: 3,
      isActive: false,
      createdBy: 1,
      createdDate: '2026-02-01T10:00:00Z',
      updatedBy: null,
      updatedDate: null,
    });
    flushInitialLoads();

    // View category via GetCategoryById
    component.openViewCategory(mockCategories[0]);
    const viewReq = httpTesting.expectOne('http://localhost:5050/api/Product/GetCategoryById/1');
    expect(viewReq.request.method).toBe('GET');
    viewReq.flush(mockCategories[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Category Details');
    component.closeViewModal();

    // Edit category & toggle isActive to false
    component.openEditCategory(mockCategories[0]);
    const editGetReq = httpTesting.expectOne('http://localhost:5050/api/Product/GetCategoryById/1');
    editGetReq.flush(mockCategories[0]);

    component.categoryForm.patchValue({ categoryName: 'Electronics Pro', isActive: false });
    component.onSaveForm();

    const updateReq = httpTesting.expectOne('http://localhost:5050/api/Product/UpdateCategory/1');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual({
      tenantId: null,
      categoryName: 'Electronics Pro',
      description: 'Devices',
      displayOrder: 1,
      isActive: false,
      updatedBy: 1,
    });
    updateReq.flush({ ...mockCategories[0], categoryName: 'Electronics Pro', isActive: false });
    flushInitialLoads();

    // Soft delete category
    component.openDeleteModal('category', 1, 'Electronics Pro');
    component.confirmSoftDelete();

    const delReq = httpTesting.expectOne(
      'http://localhost:5050/api/Product/DeleteCategory/1?updatedBy=1',
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ message: 'Category with id 1 deactivated successfully.' });
    flushInitialLoads();
  });

  it('should load dependent subcategories from API when Category changes in Product Master', () => {
    const fixture = TestBed.createComponent(ProductManagement);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushInitialLoads();

    component.selectTab('product');
    httpTesting
      .expectOne('http://localhost:5050/api/Product/GetSubCategories?isActive=true&includeAll=false')
      .flush([]);
    httpTesting
      .expectOne('http://localhost:5050/api/Product/GetProducts?isActive=true&includeAll=false')
      .flush(mockProducts);

    component.openAddModal();
    expect(component.productForm.controls.subCategoryId.disabled).toBe(true);

    component.productForm.controls.categoryId.setValue(1);
    const subReq = httpTesting.expectOne(
      'http://localhost:5050/api/Product/GetSubCategories?isActive=true&categoryId=1',
    );
    subReq.flush([
      {
        id: 5,
        categoryId: 1,
        categoryName: 'Electronics',
        subCategoryCode: 'SUB-005',
        subCategoryName: 'Keyboards',
        description: null,
        displayOrder: 1,
        isActive: true,
        createdBy: 1,
        createdDate: '2026-01-10T09:00:00Z',
        updatedBy: null,
        updatedDate: null,
      },
    ]);

    expect(component.productForm.controls.subCategoryId.enabled).toBe(true);
    expect(component.productFormSubCategories().length).toBe(1);
  });

  it('should calculate Stock Total = Qty * Price and submit via SaveProductStock', () => {
    const fixture = TestBed.createComponent(ProductManagement);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();
    flushInitialLoads();

    component.selectTab('stock');
    httpTesting
      .expectOne('http://localhost:5050/api/Product/GetProductStocks?isActive=true&includeAll=false')
      .flush([]);

    component.openAddModal();
    component.stockForm.patchValue({
      productId: 10,
      qty: 4,
      unit: 'pcs',
      price: 25.5,
      remarks: 'Restock',
      isActive: true,
    });

    expect(component.stockForm.controls.total.value).toBe(102);

    component.onSaveForm();
    const saveStockReq = httpTesting.expectOne('http://localhost:5050/api/Product/SaveProductStock');
    expect(saveStockReq.request.method).toBe('POST');
    expect(saveStockReq.request.body).toEqual({
      tenantId: null,
      productId: 10,
      qty: 4,
      unit: 'pcs',
      price: 25.5,
      total: 102,
      remarks: 'Restock',
      isActive: true,
      createdBy: 1,
    });
    saveStockReq.flush({
      id: 101,
      ...saveStockReq.request.body,
      productName: 'Mechanical Keyboard',
      productCode: 'PRD-010',
      createdDate: '2026-02-01T10:00:00Z',
      updatedBy: null,
      updatedDate: null,
    });
    httpTesting
      .expectOne('http://localhost:5050/api/Product/GetProductStocks?isActive=true&includeAll=false')
      .flush([]);
  });

  it('should include TenantId in URL path and payloads when tenantId is present in pm_current_user', () => {
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: 1, username: 'admin', email: null, role: 'Admin', tenantId: 42 }),
    );

    const fixture = TestBed.createComponent(ProductManagement);
    const component = fixture.componentInstance as any;
    fixture.detectChanges();

    httpTesting
      .match('http://localhost:5050/api/Product/42/GetCategories?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockCategories));
    httpTesting
      .match('http://localhost:5050/api/Product/42/GetProducts?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockProducts));

    component.openAddModal();
    component.categoryForm.setValue({
      categoryName: 'Tenant Cat',
      description: 'Scoped',
      displayOrder: 1,
      isActive: true,
    });
    component.onSaveForm();

    const saveReq = httpTesting.expectOne('http://localhost:5050/api/Product/42/SaveCategory');
    expect(saveReq.request.body.tenantId).toBe(42);
    saveReq.flush({ ...mockCategories[0], id: 9, categoryName: 'Tenant Cat', tenantId: 42 });

    httpTesting
      .match('http://localhost:5050/api/Product/42/GetCategories?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockCategories));

    component.openDeleteModal('category', 9, 'Tenant Cat');
    component.confirmSoftDelete();

    const delReq = httpTesting.expectOne(
      'http://localhost:5050/api/Product/42/DeleteCategory/9?updatedBy=1',
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ message: 'Deactivated' });

    httpTesting
      .match('http://localhost:5050/api/Product/42/GetCategories?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockCategories));
    httpTesting
      .match('http://localhost:5050/api/Product/42/GetProducts?isActive=true&includeAll=false')
      .forEach((req) => req.flush(mockProducts));
  });
});
