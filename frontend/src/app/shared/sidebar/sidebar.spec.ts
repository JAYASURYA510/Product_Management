import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ roleId: 1, tenantId: '11111111-1111-1111-1111-111111111111' }),
    );

    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [
        provideRouter([
          { path: 'users', component: Sidebar },
          { path: 'users/add', component: Sidebar },
          { path: 'product-management', component: Sidebar },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should render role-based navigation links loaded from Menu/GetMenuByRoleId', () => {
    const fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();

    const req = httpTesting.expectOne(
      'http://localhost:5050/api/Menu/GetMenuByRoleId/11111111-1111-1111-1111-111111111111/1',
    );
    req.flush([
      { id: 1, menuName: 'User List', icon: 'group', route: '/users', displayOrder: 1 },
      { id: 2, menuName: 'Add User', icon: 'person_add', route: '/users/add', displayOrder: 2 },
      {
        id: 3,
        menuName: 'Product Management',
        icon: 'inventory_2',
        route: '/product-management',
        displayOrder: 3,
      },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('nav a')).map((a) => ({
      text: a.querySelector('.sidebar-label')?.textContent?.trim(),
      href: a.getAttribute('href'),
    }));

    expect(links).toEqual([
      { text: 'User List', href: '/users' },
      { text: 'Add User', href: '/users/add' },
      { text: 'Product Management', href: '/product-management' },
    ]);
  });

  it('should collapse to icon-only mode when isOpen input is false', () => {
    const fixture = TestBed.createComponent(Sidebar);
    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();

    httpTesting
      .expectOne(
        'http://localhost:5050/api/Menu/GetMenuByRoleId/11111111-1111-1111-1111-111111111111/1',
      )
      .flush([
        { id: 1, menuName: 'User List', icon: 'group', route: '/users', displayOrder: 1 },
      ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const aside = compiled.querySelector('aside.sidebar');
    expect(aside?.classList.contains('sidebar--collapsed')).toBe(true);
    expect(compiled.querySelector('.sidebar-brand-name')).toBeNull();
    expect(compiled.querySelector('.sidebar-label')).toBeNull();
    expect(compiled.querySelector('nav a .sidebar-icon')?.textContent?.trim()).toBe('group');
  });
});
