import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Environment } from '../services/environment';

export interface UserListItem {
  id: string;
  username: string;
  email: string | null;
  role: string;
  createdAtUtc: string;
}

@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly env = inject(Environment);

  getUsers(): Observable<UserListItem[]> {
    return this.http.get<UserListItem[]>(this.env.buildApiUrl('users'));
  }
}
