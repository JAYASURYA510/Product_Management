import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { Environment } from '../../core/services/environment';
import { UserListItem } from '../../core/users/users.service';
import { UserList } from './user-list';

describe('UserList', () => {
  let httpTesting: HttpTestingController;
  let env: Environment;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({
        id: '11111111-1111-1111-1111-111111111111',
        username: 'admin',
        email: 'admin@productmangement.local',
        role: 'Admin',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [
        provideRouter([
          { path: 'login', component: UserList },
          { path: 'users', component: UserList },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    env = TestBed.inject(Environment);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should load and render users from protected API with bearer token', () => {
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    const req = httpTesting.expectOne(env.buildApiUrl('users'));
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer header.payload.signature');

    const mockUsers: UserListItem[] = [
      {
        id: '11111111-1111-1111-1111-111111111111',
        username: 'admin',
        email: 'admin@productmangement.local',
        role: 'Admin',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        username: 'demo',
        email: 'demo@productmangement.local',
        role: 'User',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
    ];
    req.flush(mockUsers);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const rows = compiled.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(compiled.textContent).toContain('admin');
    expect(compiled.textContent).toContain('demo');
  });

  it('should filter users by search input', () => {
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    const req = httpTesting.expectOne(env.buildApiUrl('users'));
    req.flush([
      {
        id: '1',
        username: 'admin',
        email: 'admin@productmangement.local',
        role: 'Admin',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
      {
        id: '2',
        username: 'demo',
        email: 'demo@productmangement.local',
        role: 'User',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const searchInput = compiled.querySelector<HTMLInputElement>('#users-search')!;
    searchInput.value = 'demo';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const rows = compiled.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('demo');
  });

  it('should clear session and navigate to login on sign out', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    const req = httpTesting.expectOne(env.buildApiUrl('users'));
    req.flush([]);
    fixture.detectChanges();

    const signOutBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.signout-btn',
    )!;
    signOutBtn.click();

    expect(localStorage.getItem('pm_access_token')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
