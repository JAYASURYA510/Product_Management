import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { finalize, Subject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { UserListItem, UserResponse, UsersService } from '../../core/users/users.service';
import { CommanService } from '../../core/services/comman.service';

const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

type EditUserField =
  | 'username'
  | 'fullName'
  | 'phoneNo'
  | 'emailId'
  | 'role'
  | 'password'
  | 'isActive';

export interface RoleOption {
  id: number;
  label: string;
}

@Component({
  selector: 'app-user-list',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    NgSelectComponent,
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserList implements OnInit {
  protected readonly unsubscribe$ = new Subject<void>();
  localStorageData = JSON.parse(localStorage.getItem('pm_current_user') || '{}');
  roleId = this.localStorageData.roleId;
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commanService = inject(CommanService);

  protected readonly displayedColumns: readonly string[] = [
    'user',
    'email',
    'role',
    'created',
    'actions',
  ];
  protected readonly roleOptions = [
    { id: 3, label: 'User' },
    { id: 2, label: 'Admin' },
    { id: 1, label: 'IT Admin' },
  ] as const;

  protected readonly currentUser = this.authService.currentUser;
  protected readonly isAdmin = this.authService.isAdmin;
  protected readonly users = signal<UserListItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);
  protected readonly searchQuery = signal('');
  protected readonly pageSizeOptions: readonly number[] = [5, 10, 25, 50];
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly editingUser = signal<UserListItem | null>(null);
  protected readonly isEditLoading = signal(false);
  protected readonly isSavingEdit = signal(false);
  protected readonly editError = signal<string | null>(null);

  protected readonly deletingUser = signal<UserListItem | null>(null);
  protected readonly isDeleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected readonly editForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(64)]],
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    phoneNo: ['', [Validators.pattern(PHONE_PATTERN)]],
    emailId: ['', [Validators.email, Validators.maxLength(256)]],
    role: [2, [Validators.required]],
    password: ['', [Validators.minLength(6), Validators.maxLength(100)]],
    isActive: [true],
  });

  protected readonly filteredUsers = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const allUsers = this.users();
    if (!query) {
      return allUsers;
    }

    return allUsers.filter(
      (user) =>
        user.username.toLowerCase().includes(query) ||
        (user.email ?? '').toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query),
    );
  });

  protected readonly totalUserPages = computed(() => {
    const total = this.filteredUsers().length;
    const size = Math.max(1, this.pageSize());
    return Math.max(1, Math.ceil(total / size));
  });

  protected readonly safePageIndex = computed(() =>
    Math.min(Math.max(0, this.pageIndex()), this.totalUserPages() - 1),
  );

  protected readonly userRangeLabel = computed(() => {
    const total = this.filteredUsers().length;
    if (total === 0) {
      return '0 of 0';
    }
    const size = Math.max(1, this.pageSize());
    const start = this.safePageIndex() * size + 1;
    const end = Math.min((this.safePageIndex() + 1) * size, total);
    return `${start}–${end} of ${total}`;
  });

  protected readonly paginatedUsers = computed(() => {
    const items = this.filteredUsers();
    const size = Math.max(1, this.pageSize());
    const start = this.safePageIndex() * size;
    return items.slice(start, start + size);
  });

  ngOnInit(): void {
    if (!this.isAdmin()) {
      return;
    }
    this.loadUsers();
    this.getroles();
  }

  protected loadUsers(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.usersService
      .getUsers()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (list) => {
          this.users.set(list);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.errorMessage.set('Unable to load users. Ensure the backend API is running.');
        },
      });
  }
  roleList: any;
  getroles(): void {
    this.commanService
      .list('Menu/GetAllRoles')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: unknown) => {
          if (this.localStorageData.roleId === 2) {
            this.roleList = data
            this.roleList = this.roleList.filter((role: any) => role.id > 2);
          }
        },
        error: () => {
          // Keep default roleOptions fallback if Menu/GetAllRoles fails.
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
    this.pageIndex.set(0);
  }

  protected onPageSizeChange(event: Event): void {
    const nextSize = Number((event.target as HTMLSelectElement).value);
    if (!Number.isFinite(nextSize) || nextSize <= 0) {
      return;
    }
    this.pageSize.set(nextSize);
    this.pageIndex.set(0);
  }

  protected goToFirstPage(): void {
    if (this.safePageIndex() > 0) {
      this.pageIndex.set(0);
    }
  }

  protected goToPreviousPage(): void {
    if (this.safePageIndex() > 0) {
      this.pageIndex.set(this.safePageIndex() - 1);
    }
  }

  protected goToNextPage(): void {
    if (this.safePageIndex() < this.totalUserPages() - 1) {
      this.pageIndex.set(this.safePageIndex() + 1);
    }
  }

  protected goToLastPage(): void {
    const last = this.totalUserPages() - 1;
    if (this.safePageIndex() < last) {
      this.pageIndex.set(last);
    }
  }

  protected onEditUser(user: UserListItem): void {
    debugger;
    const userId = this.toNumericId(user.id);
    if (userId === null) {
      this.actionNotice.set(`Cannot edit "${user.username}": invalid user id.`);
      return;
    }

    this.actionNotice.set(null);
    this.editError.set(null);
    this.editingUser.set(user);
    this.isEditLoading.set(true);
    this.editForm.reset({
      username: user.username,
      fullName: user.username,
      phoneNo: '',
      emailId: user.email ?? '',
      role: this.roleId,
      password: '',
      isActive: user.isActive ?? true,
    });

    this.usersService
      .getUserById(userId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isEditLoading.set(false)),
      )
      .subscribe({
        next: (detail) => {
          this.editForm.reset({
            username: detail.username,
            fullName: detail.fullName,
            phoneNo: detail.phoneNo ?? '',
            emailId: detail.emailId ?? '',
            role: detail.role,
            password: '',
            isActive: detail.isActive ?? true,
          });
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.editingUser.set(null);
            void this.router.navigate(['/login']);
            return;
          }
          this.editError.set(this.resolveApiError(err, 'Unable to load user details.'));
        },
      });
  }

  protected closeEditModal(): void {
    if (this.isSavingEdit()) {
      return;
    }
    this.editingUser.set(null);
    this.editError.set(null);
  }

  protected hasEditError(field: EditUserField, errorCode?: string): boolean {
    const control = this.editForm.controls[field];
    if (!control.invalid || !control.touched) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  protected onSaveEdit(): void {
    this.editForm.markAllAsTouched();
    this.editError.set(null);

    const target = this.editingUser();
    const userId = target ? this.toNumericId(target.id) : null;
    if (!target || userId === null || this.editForm.invalid || this.isSavingEdit()) {
      return;
    }

    const raw = this.editForm.getRawValue();
    this.isSavingEdit.set(true);

    this.usersService
      .updateUser(userId, {
        username: raw.username.trim(),
        fullName: raw.fullName.trim(),
        password: raw.password.trim() || null,
        phoneNo: raw.phoneNo.trim() || null,
        emailId: raw.emailId.trim() || null,
        role: Number(raw.role),
        updatedBy: this.localStorageData.id || null,
        isActive: raw.isActive,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSavingEdit.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.applyUpdatedUser(updated);
          this.editingUser.set(null);
          this.actionNotice.set(`Updated user "${updated.username}".`);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.editingUser.set(null);
            void this.router.navigate(['/login']);
            return;
          }
          this.editError.set(this.resolveApiError(err, 'Unable to update user. Please try again.'));
        },
      });
  }

  protected onDeleteUser(user: UserListItem): void {
    this.actionNotice.set(null);
    this.deleteError.set(null);
    this.deletingUser.set(user);
  }

  protected closeDeleteModal(): void {
    if (this.isDeleting()) {
      return;
    }
    this.deletingUser.set(null);
    this.deleteError.set(null);
  }

  protected confirmDeleteUser(): void {
    const target = this.deletingUser();
    const userId = target ? this.toNumericId(target.id) : null;
    if (!target || userId === null || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteError.set(null);

    this.usersService
      .deleteUser(userId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDeleting.set(false)),
      )
      .subscribe({
        next: () => {
          this.users.update((list) => list.filter((u) => Number(u.id) !== userId));
          this.deletingUser.set(null);
          this.actionNotice.set(`Deleted user "${target.username}".`);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            this.deletingUser.set(null);
            void this.router.navigate(['/login']);
            return;
          }
          this.deleteError.set(
            this.resolveApiError(err, 'Unable to delete user. Please try again.'),
          );
        },
      });
  }

  protected dismissActionNotice(): void {
    this.actionNotice.set(null);
  }

  private applyUpdatedUser(updated: UserResponse): void {
    const roleLabel = updated.roleName ?? (updated.role === 1 ? 'Admin' : 'User');
    this.users.update((list) =>
      list.map((item) =>
        Number(item.id) === updated.id
          ? {
            ...item,
            username: updated.username,
            email: updated.emailId,
            role: roleLabel,
            ...(updated.isActive !== undefined ? { isActive: updated.isActive } : {}),
          }
          : item,
      ),
    );
  }

  private toNumericId(value: string | number): number | null {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  private getCurrentNumericUserId(): number | null {
    const raw = this.currentUser()?.id;
    return raw !== undefined ? this.toNumericId(raw) : null;
  }

  private resolveApiError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the server.';
      }
      if (typeof error.error === 'object' && error.error !== null) {
        if ('message' in error.error) {
          return String((error.error as { message: unknown }).message);
        }
        if ('errors' in error.error) {
          const errors = (error.error as { errors: Record<string, string[]> }).errors;
          const firstError = Object.values(errors).flat()[0];
          if (firstError) {
            return firstError;
          }
        }
      }
      if (error.status === 409) {
        return 'Username is already taken.';
      }
      if (error.status === 404) {
        return 'User was not found.';
      }
    }
    return fallback;
  }
}
