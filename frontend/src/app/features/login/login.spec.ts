import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { AuthResponse } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { Environment } from '../../core/services/environment';
import { Login } from './login';

describe('Login', () => {
  let httpTesting: HttpTestingController;
  let authService: AuthService;
  let env: Environment;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([
          { path: 'login', component: Login },
          { path: 'users', component: Login },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    env = TestBed.inject(Environment);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should create the login component', () => {
    const fixture = TestBed.createComponent(Login);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render username and password inputs with eye toggle button', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const usernameInput = compiled.querySelector<HTMLInputElement>('#login-username');
    const passwordInput = compiled.querySelector<HTMLInputElement>('#login-password');
    const eyeToggle = compiled.querySelector<HTMLButtonElement>('.eye-toggle');

    expect(usernameInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
    expect(passwordInput?.type).toBe('password');
    expect(eyeToggle).toBeTruthy();
  });

  it('should toggle password visibility when eye button is clicked', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const passwordInput = compiled.querySelector<HTMLInputElement>('#login-password')!;
    const eyeToggle = compiled.querySelector<HTMLButtonElement>('.eye-toggle')!;

    expect(passwordInput.type).toBe('password');
    expect(eyeToggle.getAttribute('aria-pressed')).toBe('false');

    eyeToggle.click();
    fixture.detectChanges();

    expect(passwordInput.type).toBe('text');
    expect(eyeToggle.getAttribute('aria-pressed')).toBe('true');

    eyeToggle.click();
    fixture.detectChanges();

    expect(passwordInput.type).toBe('password');
  });

  it('should show validation errors when submitted empty', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const form = compiled.querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const errors = compiled.querySelectorAll('.field-error');
    expect(errors.length).toBe(2);
    httpTesting.expectNone(`${env.authBaseUrl}/login`);
  });

  it('should authenticate via JWT endpoint, store session, and route to /users', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const usernameInput = compiled.querySelector<HTMLInputElement>('#login-username')!;
    const passwordInput = compiled.querySelector<HTMLInputElement>('#login-password')!;

    usernameInput.value = 'admin';
    usernameInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'Admin@123';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = compiled.querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${env.authBaseUrl}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'admin', password: 'Admin@123' });

    const mockResponse: AuthResponse = {
      accessToken: 'header.payload.signature',
      tokenType: 'Bearer',
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      user: {
        id: '11111111-1111-1111-1111-111111111111',
        username: 'admin',
        email: 'admin@productmangement.local',
        role: 'Admin',
      },
    };
    req.flush(mockResponse);
    fixture.detectChanges();

    expect(authService.accessToken()).toBe('header.payload.signature');
    expect(navigateSpy).toHaveBeenCalledWith(['/users']);
  });

  it('should show error banner when backend returns 401 unauthorized', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const usernameInput = compiled.querySelector<HTMLInputElement>('#login-username')!;
    const passwordInput = compiled.querySelector<HTMLInputElement>('#login-password')!;

    usernameInput.value = 'admin';
    usernameInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'WrongPass1';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = compiled.querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${env.authBaseUrl}/login`);
    req.flush(
      { message: 'Invalid username or password.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    const banner = compiled.querySelector('.auth-error-banner');
    expect(banner?.textContent).toContain('Invalid username or password.');
  });
});
