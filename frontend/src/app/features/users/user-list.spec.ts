import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { Environment } from '../../core/services/environment';
import { UserListItem } from '../../core/users/users.service';
import { UserList } from './user-list';

describe('UserList', () => {
  let httpTesting: HttpTestingController;
  let env: Environment;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('pm_access_token', 'header.payload.signature');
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
      imports: [UserList],
      providers: [
        provideRouter([
          { path: 'login', component: UserList },
          { path: 'users', component: UserList },
          { path: 'users/add', component: UserList },
        ]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    env = TestBed.inject(Environment);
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

  it('should edit user via GET and PUT /api/user/{id}', () => {
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    const listReq = httpTesting.expectOne(env.buildApiUrl('users'));
    listReq.flush([
      {
        id: 2,
        username: 'demo',
        email: 'demo@productmangement.local',
        role: 'User',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('table.users-table.mat-mdc-table')).toBeTruthy();

    compiled.querySelector<HTMLButtonElement>('button.action-btn--edit')!.click();
    fixture.detectChanges();

    const getReq = httpTesting.expectOne(env.buildApiUrl('user/2'));
    expect(getReq.request.method).toBe('GET');
    getReq.flush({
      id: 2,
      username: 'demo',
      fullName: 'Demo User',
      phoneNo: '9876543210',
      emailId: 'demo@productmangement.local',
      role: 2,
      roleName: 'User',
      createdBy: 1,
      createdDate: '2026-12-06T14:00:00Z',
      updatedBy: null,
      updatedDate: null,
    });
    fixture.detectChanges();

    const fullNameInput = compiled.querySelector<HTMLInputElement>('#edit-fullname')!;
    fullNameInput.value = 'Demo Updated';
    fullNameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    compiled.querySelector<HTMLFormElement>('.edit-user-modal form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const putReq = httpTesting.expectOne(env.buildApiUrl('user/2'));
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      username: 'demo',
      fullName: 'Demo Updated',
      password: null,
      phoneNo: '9876543210',
      emailId: 'demo@productmangement.local',
      role: 2,
      updatedBy: 1,
    });

    putReq.flush({
      id: 2,
      username: 'demo',
      fullName: 'Demo Updated',
      phoneNo: '9876543210',
      emailId: 'demo@productmangement.local',
      role: 2,
      roleName: 'User',
      createdBy: 1,
      createdDate: '2026-12-06T14:00:00Z',
      updatedBy: 1,
      updatedDate: '2026-12-07T14:00:00Z',
    });
    fixture.detectChanges();

    expect(compiled.querySelector('.edit-user-modal')).toBeNull();
    expect(compiled.querySelector('.action-notice')?.textContent).toContain('Updated user "demo".');
  });

  it('should delete user via DELETE /api/user/{id} after confirmation', () => {
    const fixture = TestBed.createComponent(UserList);
    fixture.detectChanges();

    const listReq = httpTesting.expectOne(env.buildApiUrl('users'));
    listReq.flush([
      {
        id: 2,
        username: 'demo',
        email: 'demo@productmangement.local',
        role: 'User',
        createdAtUtc: '2026-12-06T14:00:00Z',
      },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    compiled.querySelector<HTMLButtonElement>('button.action-btn--delete')!.click();
    fixture.detectChanges();

    const confirmBtn = compiled.querySelector<HTMLButtonElement>(
      '.delete-user-modal .pm-btn--danger',
    )!;
    expect(confirmBtn).toBeTruthy();
    confirmBtn.click();
    fixture.detectChanges();

    const deleteReq = httpTesting.expectOne(env.buildApiUrl('user/2'));
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    fixture.detectChanges();

    expect(compiled.querySelector('.delete-user-modal')).toBeNull();
    expect(compiled.querySelector('.action-notice')?.textContent).toContain('Deleted user "demo".');
    expect(compiled.querySelectorAll('tbody tr').length).toBe(0);
  });
});
