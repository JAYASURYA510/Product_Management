import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Navbar } from './navbar';

describe('Navbar', () => {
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
      imports: [Navbar],
      providers: [
        provideRouter([
          { path: 'login', component: Navbar },
          { path: 'users', component: Navbar },
          { path: 'users/add', component: Navbar },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should render centered User List and Add User navigation links', () => {
    const fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const links = Array.from(compiled.querySelectorAll('nav a')).map((a) => ({
      text: a.textContent?.trim(),
      href: a.getAttribute('href'),
    }));

    expect(links).toEqual([
      { text: 'User List', href: '/users' },
      { text: 'Add User', href: '/users/add' },
    ]);
  });

  it('should open user popup when username is clicked and sign out from popup', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    const fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.user-popup')).toBeNull();

    const trigger = compiled.querySelector<HTMLButtonElement>('.user-trigger')!;
    trigger.click();
    fixture.detectChanges();

    const popup = compiled.querySelector('.user-popup');
    expect(popup).toBeTruthy();
    expect(popup?.textContent).toContain('admin');
    expect(popup?.textContent).toContain('Admin');

    const signOutBtn = compiled.querySelector<HTMLButtonElement>('.popup-signout')!;
    signOutBtn.click();
    fixture.detectChanges();

    expect(compiled.querySelector('.user-popup')).toBeNull();
    expect(localStorage.getItem('pm_access_token')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
