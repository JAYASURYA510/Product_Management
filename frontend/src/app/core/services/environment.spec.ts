import { TestBed } from '@angular/core/testing';
import { Environment } from './environment';

describe('Environment', () => {
  let service: Environment;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Environment);
  });

  it('should expose apiBaseUrl and authBaseUrl', () => {
    expect(service.apiBaseUrl).toBe('http://localhost:5050/api');
    expect(service.authBaseUrl).toBe('http://localhost:5050/api/auth');
  });

  it('should build normalized API endpoint URLs', () => {
    expect(service.buildApiUrl('/products')).toBe('http://localhost:5050/api/products');
    expect(service.buildApiUrl('auth/login')).toBe('http://localhost:5050/api/auth/login');
  });

  it('should detect API URLs for interceptor header injection', () => {
    expect(service.isApiUrl('http://localhost:5050/api/auth/me')).toBe(true);
    expect(service.isApiUrl('/api/auth/me')).toBe(true);
    expect(service.isApiUrl('https://example.com/public')).toBe(false);
  });
});
