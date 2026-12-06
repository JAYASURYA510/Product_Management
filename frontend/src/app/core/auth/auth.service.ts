import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { Environment } from '../services/environment';
import { AuthResponse, LoginRequest, RegisterRequest, UserProfile } from './auth.models';

const TOKEN_STORAGE_KEY = 'pm_access_token';
const EXPIRES_STORAGE_KEY = 'pm_token_expires_at';
const USER_STORAGE_KEY = 'pm_current_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly env = inject(Environment);
  private readonly apiBase = this.env.authBaseUrl;

  private readonly _accessToken = signal<string | null>(this.readStoredToken());
  private readonly _currentUser = signal<UserProfile | null>(this.readStoredUser());

  readonly accessToken = this._accessToken.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken() && this._currentUser()));

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/login`, payload)
      .pipe(tap((response) => this.persistSession(response)));
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/register`, payload)
      .pipe(tap((response) => this.persistSession(response)));
  }

  fetchCurrentUser(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiBase}/me`).pipe(
      tap((user) => {
        this._currentUser.set(user);
        this.safeWriteStorage(USER_STORAGE_KEY, JSON.stringify(user));
      }),
      catchError((error) => {
        this.logout();
        return throwError(() => error);
      }),
    );
  }

  logout(): void {
    this._accessToken.set(null);
    this._currentUser.set(null);
    this.safeRemoveStorage(TOKEN_STORAGE_KEY);
    this.safeRemoveStorage(EXPIRES_STORAGE_KEY);
    this.safeRemoveStorage(USER_STORAGE_KEY);
  }

  private persistSession(response: AuthResponse): void {
    this._accessToken.set(response.accessToken);
    this._currentUser.set(response.user);
    this.safeWriteStorage(TOKEN_STORAGE_KEY, response.accessToken);
    this.safeWriteStorage(EXPIRES_STORAGE_KEY, response.expiresAtUtc);
    this.safeWriteStorage(USER_STORAGE_KEY, JSON.stringify(response.user));
  }

  private readStoredToken(): string | null {
    const token = this.safeReadStorage(TOKEN_STORAGE_KEY);
    const expiresAt = this.safeReadStorage(EXPIRES_STORAGE_KEY);

    if (!token || !expiresAt) {
      return null;
    }

    const expiryMs = Date.parse(expiresAt);
    if (Number.isNaN(expiryMs) || expiryMs <= Date.now()) {
      this.safeRemoveStorage(TOKEN_STORAGE_KEY);
      this.safeRemoveStorage(EXPIRES_STORAGE_KEY);
      this.safeRemoveStorage(USER_STORAGE_KEY);
      return null;
    }

    return token;
  }

  private readStoredUser(): UserProfile | null {
    if (!this.readStoredToken()) {
      return null;
    }

    const raw = this.safeReadStorage(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  private safeReadStorage(key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private safeWriteStorage(key: string, value: string): void {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }

  private safeRemoveStorage(key: string): void {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }
}
