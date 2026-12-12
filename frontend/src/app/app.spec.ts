import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should hide navbar, sidebar, and footer when unauthenticated', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('app-navbar')).toBeNull();
    expect(compiled.querySelector('app-sidebar')).toBeNull();
    expect(compiled.querySelector('app-footer')).toBeNull();
  });

  it('should render the sidebar and toggle it from the navbar button when authenticated', () => {
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: '1', username: 'admin', email: null, role: 'Admin' }),
    );

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const sidebarAside = compiled.querySelector('app-sidebar aside.sidebar')!;
    const toggleBtn = compiled.querySelector<HTMLButtonElement>('app-navbar .sidebar-toggle')!;

    expect(sidebarAside).toBeTruthy();
    expect(sidebarAside.classList.contains('sidebar--collapsed')).toBe(false);

    toggleBtn.click();
    fixture.detectChanges();
    expect(sidebarAside.classList.contains('sidebar--collapsed')).toBe(true);

    toggleBtn.click();
    fixture.detectChanges();
    expect(sidebarAside.classList.contains('sidebar--collapsed')).toBe(false);
  });

  it('should render the footer bar when authenticated', () => {
    localStorage.setItem('pm_access_token', 'header.payload.signature');
    localStorage.setItem('pm_token_expires_at', new Date(Date.now() + 3600_000).toISOString());
    localStorage.setItem(
      'pm_current_user',
      JSON.stringify({ id: '1', username: 'admin', email: null, role: 'Admin' }),
    );

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const footer = compiled.querySelector('app-footer footer.app-footer');

    expect(footer).toBeTruthy();
    expect(footer?.textContent).toContain('Copyright reserved by ProductMangement.');
  });
});
