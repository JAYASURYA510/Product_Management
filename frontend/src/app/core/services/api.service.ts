import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Environment } from './environment';

export interface ApiRequestOptions {
  headers?: HttpHeaders | Record<string, string | string[]>;
  context?: HttpContext;
  params?:
    | HttpParams
    | Record<string, string | number | boolean | ReadonlyArray<string | number | boolean>>;
  reportProgress?: boolean;
  withCredentials?: boolean;
}

/**
 * Shared HTTP wrapper that centralizes API base URL resolution and REST operations.
 */
@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly env = inject(Environment);

  get<T>(endpoint: string, options?: ApiRequestOptions): Observable<T> {
    return this.http.get<T>(this.resolveUrl(endpoint), options);
  }

  post<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.post<TResponse>(this.resolveUrl(endpoint), body, options);
  }

  put<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.put<TResponse>(this.resolveUrl(endpoint), body, options);
  }

  patch<TResponse, TBody = unknown>(
    endpoint: string,
    body: TBody,
    options?: ApiRequestOptions,
  ): Observable<TResponse> {
    return this.http.patch<TResponse>(this.resolveUrl(endpoint), body, options);
  }

  delete<T = void>(endpoint: string, options?: ApiRequestOptions): Observable<T> {
    return this.http.delete<T>(this.resolveUrl(endpoint), options);
  }

  private resolveUrl(endpoint: string): string {
    if (/^https?:\/\//i.test(endpoint)) {
      return endpoint;
    }

    const normalized = endpoint.replace(/^\/+/, '');
    if (normalized === 'api') {
      return this.env.apiBaseUrl;
    }
    if (normalized.startsWith('api/')) {
      return this.env.buildApiUrl(normalized.slice(4));
    }
    return this.env.buildApiUrl(normalized);
  }
}
