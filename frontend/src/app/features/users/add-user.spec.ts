import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { Environment } from '../../core/services/environment';
import { AddUser } from './add-user';

describe('AddUser', () => {
  let httpTesting: HttpTestingController;
  let env: Environment;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'existing.admin.jwt');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({
        id: '1',
        username: 'admin',
        email: 'admin@productmangement.local',
        role: 'Admin',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [AddUser],
      providers: [
        provideRouter([{ path: 'users', component: AddUser }]),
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

  function fillValidForm(compiled: HTMLElement, username = 'new_user'): void {
    const setVal = (selector: string, val: string) => {
      const el = compiled.querySelector<HTMLInputElement>(selector)!;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#add-fullname', 'Alex');
    setVal('#add-lastname', 'Morgan');
    setVal('#add-mobile', '+1 555-0199');
    setVal('#add-username', username);
    setVal('#add-email', 'new@example.com');
    setVal('#add-password', 'Secret@123');

    const roleSelect = compiled.querySelector<HTMLSelectElement>('#add-role')!;
    roleSelect.value = 'Admin';
    roleSelect.dispatchEvent(new Event('change'));
  }

  it('should render full name, last name, mobile number, and role dropdown', () => {
    const fixture = TestBed.createComponent(AddUser);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('#add-fullname')).toBeTruthy();
    expect(compiled.querySelector('#add-lastname')).toBeTruthy();
    expect(compiled.querySelector('#add-mobile')).toBeTruthy();
    const roleSelect = compiled.querySelector<HTMLSelectElement>('#add-role');
    expect(roleSelect).toBeTruthy();
    expect(Array.from(roleSelect!.options).map((o) => o.value)).toEqual(['User', 'Admin']);
  });

  it('should create user with new fields without overwriting current JWT and navigate to /users', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const fixture = TestBed.createComponent(AddUser);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    fillValidForm(compiled);
    fixture.detectChanges();

    const form = compiled.querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(env.buildApiUrl('user'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer existing.admin.jwt');
    expect(req.request.body).toEqual({
      username: 'new_user',
      password: 'Secret@123',
      fullName: 'Alex Morgan',
      phoneNo: '+1 555-0199',
      emailId: 'new@example.com',
      role: 1,
      createdBy: 1,
    });

    req.flush({
      id: 2,
      username: 'new_user',
      fullName: 'Alex Morgan',
      phoneNo: '+1 555-0199',
      emailId: 'new@example.com',
      role: 1,
      roleName: 'Admin',
      createdBy: 1,
      createdDate: new Date().toISOString(),
      updatedBy: null,
      updatedDate: null,
    });
    fixture.detectChanges();

    expect(localStorage.getItem('pm_access_token')).toBe('existing.admin.jwt');
    expect(navigateSpy).toHaveBeenCalledWith(['/users']);
  });

  it('should show conflict message when username already exists', () => {
    const fixture = TestBed.createComponent(AddUser);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    fillValidForm(compiled, 'admin');
    fixture.detectChanges();

    compiled.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(env.buildApiUrl('user'));
    req.flush({ message: 'Username is already taken.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(compiled.querySelector('.form-error-banner')?.textContent).toContain(
      'Username is already taken.',
    );
  });
});
