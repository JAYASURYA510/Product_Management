import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { UsersService } from '../../core/users/users.service';
import { CommanService } from '../../core/services/comman.service';
import { NgSelectComponent } from '@ng-select/ng-select';

const MOBILE_PATTERN = /^[0-9+\-\s()]{7,15}$/;

export interface AddUserRoleOption {
  id: number;
  roleName: string;
}

type AddUserField =
  | 'fullName'
  | 'lastName'
  | 'mobileNumber'
  | 'role'
  | 'username'
  | 'email'
  | 'password'
  | 'isActive';

@Component({
  selector: 'app-add-user',
  imports: [ReactiveFormsModule, RouterLink, NgSelectComponent],
  templateUrl: './add-user.html',
  styleUrl: './add-user.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUser implements OnInit {
  localStorageData = JSON.parse(localStorage.getItem('pm_current_user') || '{}');
  roleId = this.localStorageData.roleId;
  tenantId = this.localStorageData.tenantId;
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commanService = inject(CommanService);

  protected readonly isAdmin = this.authService.isAdmin;
  protected readonly showPassword = signal(false);
  protected readonly submitted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly addUserForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    mobileNumber: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
    role: [null, [Validators.required]],
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    isActive: [true],
  });

  ngOnInit(): void {
    if (!this.isAdmin()) {
      return;
    }
    this.getroles();
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected hasError(controlName: AddUserField, errorCode?: string): boolean {
    const control = this.addUserForm.controls[controlName];
    const shouldShow = control.invalid && (control.touched || this.submitted());
    if (!shouldShow) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    this.formError.set(null);
    this.addUserForm.markAllAsTouched();

    if (this.addUserForm.invalid || this.isSubmitting()) {
      return;
    }

    const { fullName, lastName, mobileNumber, role, username, email, password, isActive } =
      this.addUserForm.getRawValue();
    const combinedFullName = [fullName.trim(), lastName.trim()].filter(Boolean).join(' ');
    const trimmedPhone = mobileNumber.trim();
    const trimmedEmail = email.trim();
    const createdBy = this.localStorageData.id || null;
    this.isSubmitting.set(true);

    this.usersService
      .createUser({
        username: username.trim(),
        password,
        fullName: combinedFullName,
        phoneNo: trimmedPhone || null,
        emailId: trimmedEmail || null,
        role: Number(role),
        createdBy,
        tenantId: this.roleId !== 1 ? this.tenantId : null,
        isActive,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          void this.router.navigate(['/users']);
        },
        error: (err: unknown) => {
          this.formError.set(this.resolveErrorMessage(err));
        },
      });
  }

   roleList : any;
   getroles(): void {
    this.commanService
      .list('Menu/GetAllRoles')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: unknown) => {
          this.roleList = data
          if(this.localStorageData.roleId === 2){
            this.roleList = this.roleList.filter((role: any) => role.id > 2);
          }
        },
        error: () => {
          // Keep default roleOptions fallback if Menu/GetAllRoles fails.
        },
      });
  }


  private resolveErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the server.';
      }
      if (error.status === 401) {
        return 'Your session has expired. Please log in again.';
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
    }
    return 'Unable to create user. Please try again.';
  }
}
