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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommanService } from '../../core/services/comman.service';

export interface RoleOption {
  id: number;
  roleName: string;
}

export interface MenuItem {
  id: number;
  name: string;
  url: string | null;
}

export interface SaveMenuRequest {
  roleId: number;
  menuIds: number[];
}

@Component({
  selector: 'app-page-access',
  imports: [ReactiveFormsModule, RouterLink, MatTableModule, MatCheckboxModule, NgSelectComponent],
  templateUrl: './page-access.html',
  styleUrl: './page-access.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageAccess implements OnInit {
  localStorageData = JSON.parse(localStorage.getItem('pm_current_user') || '{}');
  tenantId = this.localStorageData.tenantId;
  roleId = this.localStorageData.roleId;
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly commanService = inject(CommanService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isAdmin = this.authService.isAdmin;

  protected readonly displayedColumns: readonly string[] = ['select', 'name', 'url', 'access'];

  protected readonly roles = signal<RoleOption[]>([]);
  protected readonly menus = signal<MenuItem[]>([]);
  protected readonly selectedMenuIds = signal<number[]>([]);
  protected readonly savedMenuIds = signal<number[]>([]);
  protected readonly searchQuery = signal('');

  protected readonly isLoadingInitial = signal(false);
  protected readonly isLoadingRoleMenus = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly accessForm = this.fb.group({
    roleId: [null as number | null, [Validators.required]],
    menuIds: this.fb.nonNullable.control<number[]>([]),
  });

  private readonly selectedRoleSignal = signal<number | null>(null);

  protected readonly selectedRoleId = computed(() => {
    const roles = this.roles();
    const roleId = this.selectedRoleSignal();
    return roleId !== null && roles.some((r) => r.id === roleId) ? roleId : null;
  });

  protected readonly filteredMenus = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const allMenus = this.menus();
    if (!query) {
      return allMenus;
    }

    return allMenus.filter(
      (menu) =>
        menu.name.toLowerCase().includes(query) ||
        (menu.url ?? '').toLowerCase().includes(query),
    );
  });

  protected readonly isAllFilteredSelected = computed(() => {
    const visible = this.filteredMenus();
    if (visible.length === 0) {
      return false;
    }
    const selected = new Set(this.selectedMenuIds());
    return visible.every((menu) => selected.has(menu.id));
  });

  protected readonly isSomeFilteredSelected = computed(() => {
    const visible = this.filteredMenus();
    if (visible.length === 0) {
      return false;
    }
    const selected = new Set(this.selectedMenuIds());
    const selectedCount = visible.filter((menu) => selected.has(menu.id)).length;
    return selectedCount > 0 && selectedCount < visible.length;
  });

  protected readonly hasUnsavedChanges = computed(() => {
    const current = [...this.selectedMenuIds()].sort((a, b) => a - b);
    const saved = [...this.savedMenuIds()].sort((a, b) => a - b);
    return current.length !== saved.length || current.some((id, idx) => id !== saved[idx]);
  });

  ngOnInit(): void {
    if (!this.isAdmin()) {
      return;
    }

    this.accessForm.controls.roleId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((roleId) => {
        const numericId = roleId !== null ? Number(roleId) : null;
        const validId = numericId !== null && Number.isInteger(numericId) && numericId > 0 ? numericId : null;
        this.selectedRoleSignal.set(validId);
        this.saveError.set(null);
        this.actionNotice.set(null);

        if (validId !== null) {
          this.getMenuByRoleId(validId);
        } else {
          this.selectedMenuIds.set([]);
          this.savedMenuIds.set([]);
          this.accessForm.controls.menuIds.setValue([]);
        }
      });

    this.getroles();
    this.getAllMenus();
  }

  getroles(): void {
    this.commanService
      .list('Menu/GetAllRoles')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any) => {
          let roleList = Array.isArray(data) ? data : [];
          if (this.localStorageData.roleId === 2) {
            roleList = roleList.filter((role: any) => role.id > 2);
          }
          this.roles.set(roleList);

          const currentRoleId = this.accessForm.controls.roleId.value;
          const targetRoleId =
            currentRoleId !== null && roleList.some((r: any) => r.id === currentRoleId)
              ? currentRoleId
              : (roleList[0]?.id ?? null);

          if (targetRoleId !== null) {
            if (targetRoleId === currentRoleId) {
              this.selectedRoleSignal.set(targetRoleId);
              this.getMenuByRoleId(targetRoleId);
            } else {
              this.accessForm.controls.roleId.setValue(targetRoleId);
            }
          } else {
            this.selectedRoleSignal.set(null);
            this.selectedMenuIds.set([]);
            this.savedMenuIds.set([]);
            this.accessForm.controls.menuIds.setValue([]);
          }
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.errorMessage.set('Unable to load roles. Ensure the backend API is running.');
        },
      });
  }

  getAllMenus(): void {
    this.isLoadingInitial.set(true);
    this.errorMessage.set(null);

    this.commanService
      .list('Menu/getAllMenu')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingInitial.set(false)),
      )
      .subscribe({
        next: (data: any) => {
          const list = Array.isArray(data) ? data : [];
          this.menus.set(
            list.map((item: any) => ({
              id: Number(item.id ?? item.menuId),
              name: String(item.menuName ?? item.name ?? item.title ?? ''),
              url: item.url ?? item.path ?? item.route ?? null,
            })),
          );
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.errorMessage.set('Unable to load menus. Ensure the backend API is running.');
        },
      });
  }

  getMenuByRoleId(roleId: number): void {
    this.isLoadingRoleMenus.set(true);
    this.saveError.set(null);

    this.commanService
      .list(`Menu/GetMenuByRoleId/${this.tenantId}/${roleId}`)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingRoleMenus.set(false)),
      )
      .subscribe({
        next: (data: any) => {
          const list = Array.isArray(data) ? data : [];
          const ids = Array.from(
            new Set(
              list
                .filter((item: any) =>
                  typeof item === 'object' && item !== null && 'hasAccess' in item
                    ? Boolean(item.hasAccess)
                    : true,
                )
                .map((item: any) =>
                  typeof item === 'number' ? item : Number(item.menuId ?? item.id),
                )
                .filter((id: number) => Number.isInteger(id) && id > 0),
            ),
          );
          this.selectedMenuIds.set(ids);
          this.savedMenuIds.set(ids);
          this.accessForm.controls.menuIds.setValue(ids);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          this.selectedMenuIds.set([]);
          this.savedMenuIds.set([]);
          this.accessForm.controls.menuIds.setValue([]);
          this.saveError.set('Unable to load assigned menus for this role.');
        },
      });
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected isMenuSelected(menuId: number): boolean {
    return this.selectedMenuIds().includes(menuId);
  }

  protected toggleMenu(menuId: number, checked: boolean): void {
    this.actionNotice.set(null);
    this.saveError.set(null);

    const current = new Set(this.selectedMenuIds());
    if (checked) {
      current.add(menuId);
    } else {
      current.delete(menuId);
    }
    const ids = [...current];
    this.selectedMenuIds.set(ids);
    this.accessForm.controls.menuIds.setValue(ids);
  }

  protected toggleAllFiltered(checked: boolean): void {
    this.actionNotice.set(null);
    this.saveError.set(null);

    const current = new Set(this.selectedMenuIds());
    for (const menu of this.filteredMenus()) {
      if (checked) {
        current.add(menu.id);
      } else {
        current.delete(menu.id);
      }
    }
    const ids = [...current];
    this.selectedMenuIds.set(ids);
    this.accessForm.controls.menuIds.setValue(ids);
  }

  protected resetSelection(): void {
    this.actionNotice.set(null);
    this.saveError.set(null);
    const saved = [...this.savedMenuIds()];
    this.selectedMenuIds.set(saved);
    this.accessForm.controls.menuIds.setValue(saved);
  }

  protected dismissActionNotice(): void {
    this.actionNotice.set(null);
  }

  protected onSave(): void {
    this.accessForm.markAllAsTouched();
    this.saveError.set(null);
    this.actionNotice.set(null);

    const roleId = this.selectedRoleId();
    if (roleId === null || this.isSaving() || this.isLoadingRoleMenus()) {
      return;
    }

    const menuIds = [...this.selectedMenuIds()];
    const payload: SaveMenuRequest = { roleId, menuIds };
    this.isSaving.set(true);

    this.commanService
      .create(`Menu/SaveMenu/${this.tenantId}`, payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSaving.set(false)),
      )
      .subscribe({
        next: () => {
          this.savedMenuIds.set(menuIds);
          const roleName = this.roles().find((r) => r.id === roleId)?.roleName ?? 'selected role';
          this.actionNotice.set(`Saved page access for "${roleName}".`);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 401) {
            void this.router.navigate(['/login']);
            return;
          }
          const msg =
            err instanceof HttpErrorResponse &&
            typeof err.error === 'object' &&
            err.error !== null &&
            'message' in err.error
              ? String((err.error as { message: unknown }).message)
              : 'Unable to save page access. Please try again.';
          this.saveError.set(msg);
        },
      });
  }
}
