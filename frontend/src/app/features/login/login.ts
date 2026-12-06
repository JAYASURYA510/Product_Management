import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly showPassword = signal(false);
  protected readonly submitted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly authError = signal<string | null>(null);
  protected readonly currentUser = this.authService.currentUser;

  protected readonly loginForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    if (this.authService.accessToken()) {
      this.authService
        .fetchCurrentUser()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            void this.router.navigate(['/users']);
          },
          error: () => {
            // Expired or invalid token is cleared inside AuthService.
          },
        });
    }
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected hasError(controlName: 'username' | 'password', errorCode?: string): boolean {
    const control = this.loginForm.controls[controlName];
    const shouldShow = control.invalid && (control.touched || this.submitted());
    if (!shouldShow) {
      return false;
    }
    return errorCode ? control.hasError(errorCode) : true;
  }

  protected onSubmit(): void {
    this.submitted.set(true);
    this.authError.set(null);
    this.loginForm.markAllAsTouched();

    if (this.loginForm.invalid || this.isSubmitting()) {
      return;
    }

    const { username, password } = this.loginForm.getRawValue();
    this.isSubmitting.set(true);

    this.authService
      .login({ username: username.trim(), password })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          void this.router.navigate(['/users']);
        },
        error: (err: unknown) => {
          this.authError.set(this.resolveErrorMessage(err));
        },
      });
  }

  protected signOut(): void {
    this.authService.logout();
    this.submitted.set(false);
    this.authError.set(null);
    this.showPassword.set(false);
    this.loginForm.reset({ username: '', password: '' });
  }

  private resolveErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'Unable to reach the authentication server.';
      }
      const apiMessage =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String((error.error as { message: unknown }).message)
          : null;
      if (apiMessage) {
        return apiMessage;
      }
      if (error.status === 401) {
        return 'Invalid username or password.';
      }
    }
    return 'Sign in failed. Please try again.';
  }
}
