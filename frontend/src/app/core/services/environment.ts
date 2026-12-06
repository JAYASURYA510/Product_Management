import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class Environment {
  readonly production: boolean = environment.production;
  readonly apiBaseUrl: string = environment.apiBaseUrl.replace(/\/+$/, '');
  readonly authBaseUrl: string = `${this.apiBaseUrl}/auth`;

  buildApiUrl(path: string): string {
    const normalizedPath = path.replace(/^\/+/, '');
    return `${this.apiBaseUrl}/${normalizedPath}`;
  }

  isApiUrl(url: string): boolean {
    return url.startsWith(this.apiBaseUrl) || url.startsWith('/api');
  }
}
