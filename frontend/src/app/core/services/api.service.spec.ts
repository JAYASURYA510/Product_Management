import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiService } from './api.service';
import { Environment } from './environment';

describe('ApiService', () => {
  let apiService: ApiService;
  let httpTesting: HttpTestingController;
  let env: Environment;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    apiService = TestBed.inject(ApiService);
    httpTesting = TestBed.inject(HttpTestingController);
    env = TestBed.inject(Environment);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should resolve relative and /api-prefixed endpoints via Environment', () => {
    apiService.get('users').subscribe();
    const usersReq = httpTesting.expectOne(env.buildApiUrl('users'));
    expect(usersReq.request.method).toBe('GET');
    usersReq.flush([]);

    apiService.post('/api/user', { username: 'alice' }).subscribe();
    const createReq = httpTesting.expectOne(env.buildApiUrl('user'));
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ username: 'alice' });
    createReq.flush({});
  });

  it('should support put, patch, and delete calls', () => {
    apiService.put('user/5', { fullName: 'Alice' }).subscribe();
    const putReq = httpTesting.expectOne(env.buildApiUrl('user/5'));
    expect(putReq.request.method).toBe('PUT');
    putReq.flush({});

    apiService.patch('user/5', { role: 1 }).subscribe();
    const patchReq = httpTesting.expectOne(env.buildApiUrl('user/5'));
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({});

    apiService.delete('user/5').subscribe();
    const delReq = httpTesting.expectOne(env.buildApiUrl('user/5'));
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });
});
