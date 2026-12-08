import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

interface AppEnvironmentConfig {
  production: boolean;
  apiBaseUrl?: string;
  baseUrl?: string;
  apiUrl?: string;
}

@Injectable({
  providedIn: 'root',
})
export class Environment {
  private readonly config = environment as AppEnvironmentConfig;
  readonly production: boolean = this.config.production;
  readonly apiBaseUrl: string = (
    this.config.apiBaseUrl ??
    this.config.baseUrl ??
    this.config.apiUrl ??
    '/api'
  ).replace(/\/+$/, '');
  readonly authBaseUrl: string = `${this.apiBaseUrl}/auth`;

  buildApiUrl(path: string): string {
    const normalizedPath = path.replace(/^\/+/, '');
    return `${this.apiBaseUrl}/${normalizedPath}`;
  }

  isApiUrl(url: string): boolean {
    return url.startsWith(this.apiBaseUrl) || url.startsWith('/api');
  }
}
