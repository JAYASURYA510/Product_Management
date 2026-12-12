import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../services/api.service';

export interface UserListItem {
  id: string | number;
  username: string;
  email: string | null;
  role: string;
  createdAtUtc: string;
  isActive?: boolean;
}

export interface UserResponse {
  id: number;
  username: string;
  fullName: string;
  phoneNo: string | null;
  emailId: string | null;
  role: number;
  roleName: string | null;
  isActive?: boolean;
  createdBy: number | null;
  createdDate: string;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  fullName: string;
  phoneNo?: string | null;
  emailId?: string | null;
  role: number;
  createdBy?: number | null;
  tenantId?: any;
  isActive?: boolean;
}

export interface UpdateUserRequest {
  username: string;
  fullName: string;
  password?: string | null;
  phoneNo?: string | null;
  emailId?: string | null;
  role: number;
  updatedBy?: number | null;
  isActive?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly api = inject(ApiService);

  getUsers(): Observable<UserListItem[]> {
    return this.api.get<UserListItem[]>('users');
  }

  getUserById(id: number): Observable<UserResponse> {
    return this.api.get<UserResponse>(`user/${id}`);
  }

  createUser(payload: CreateUserRequest): Observable<UserResponse> {
    return this.api.post<UserResponse, CreateUserRequest>('user', payload);
  }

  updateUser(id: number, payload: UpdateUserRequest): Observable<UserResponse> {
    return this.api.put<UserResponse, UpdateUserRequest>(`user/${id}`, payload);
  }

  deleteUser(id: number): Observable<void> {
    return this.api.delete<void>(`user/${id}`);
  }
}
