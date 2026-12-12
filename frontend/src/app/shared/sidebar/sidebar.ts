import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { finalize } from 'rxjs';
import { CommanService } from '../../core/services/comman.service';

export interface RoleMenuChildResponse {
  id: number;
  menuName: string;
  icon: string | null;
  route: string | null;
  parentId?: number | null;
  parentName?: string | null;
  displayOrder?: number | null;
  tenant?: unknown;
}

export interface RoleMenuItemResponse {
  id?: number;
  menuName?: string | null;
  icon: string | null;
  route?: string | null;
  parentId?: number | null;
  parentName?: string | null;
  displayOrder?: number | null;
  tenant?: unknown;
  children?: RoleMenuChildResponse[] | null;
}

export interface SidebarNavLeaf {
  id: number;
  label: string;
  icon: string;
  route: string;
  displayOrder: number;
}

export interface SidebarNavGroup {
  kind: 'group';
  key: string;
  label: string;
  icon: string | null;
  displayOrder: number;
  children: SidebarNavLeaf[];
}

export interface SidebarNavLink {
  kind: 'link';
  key: string;
  label: string;
  icon: string;
  route: string;
  displayOrder: number;
}

export type SidebarNavItem = SidebarNavGroup | SidebarNavLink;

interface StoredUserMeta {
  roleId?: number | string;
  tenantId?: number | string;
}

const DEFAULT_MENU_ICON = 'article';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar implements OnInit {
  private readonly commanApi = inject(CommanService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOpen = input<boolean>(true);
  readonly linkClicked = output<void>();

  readonly localStorageData: StoredUserMeta = this.readStoredUser();
  readonly roleId = this.localStorageData.roleId;
  readonly tenantId = this.localStorageData.tenantId;

  protected readonly menuItems = signal<SidebarNavItem[]>([]);
  protected readonly expandedGroups = signal<Record<string, boolean>>({});
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.getRoleBasedMenu();
  }

  getRoleBasedMenu(): void {
    if (this.tenantId == null || this.roleId == null) {
      this.menuItems.set([]);
      this.errorMessage.set(null);
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.commanApi
      .list(`Menu/GetMenuByRoleId/${this.tenantId}/${this.roleId}`)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (data: unknown) => {
          const normalized = this.normalizeMenuItems(data);
          const expanded: Record<string, boolean> = {};
          for (const item of normalized) {
            if (item.kind === 'group') {
              expanded[item.key] = this.expandedGroups()[item.key] ?? true;
            }
          }
          this.expandedGroups.set(expanded);
          this.menuItems.set(normalized);
        },
        error: () => {
          this.menuItems.set([]);
          this.errorMessage.set('Unable to load navigation menu.');
        },
      });
  }

  protected isGroupExpanded(key: string): boolean {
    return this.expandedGroups()[key] ?? true;
  }

  protected toggleGroup(key: string): void {
    this.expandedGroups.update((state) => ({
      ...state,
      [key]: !(state[key] ?? true),
    }));
  }

  protected onLinkClick(): void {
    this.linkClicked.emit();
  }

  private normalizeMenuItems(raw: unknown): SidebarNavItem[] {
    if (!Array.isArray(raw)) {
      return [];
    }

    const items: SidebarNavItem[] = [];

    raw.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') {
        return;
      }

      const item = entry as RoleMenuItemResponse;
      const displayOrder = this.toDisplayOrder(item.displayOrder);

      if (Array.isArray(item.children) && item.children.length > 0) {
        const children: SidebarNavLeaf[] = item.children
          .map((child): SidebarNavLeaf | null => {
            const label = String(child.menuName ?? '').trim();
            const route = this.normalizeRoute(child.route);
            if (!label || !route) {
              return null;
            }
            return {
              id: Number(child.id),
              label,
              icon: this.normalizeIcon(child.icon) ?? DEFAULT_MENU_ICON,
              route,
              displayOrder: this.toDisplayOrder(child.displayOrder),
            };
          })
          .filter((child): child is SidebarNavLeaf => child !== null)
          .sort((a, b) => a.displayOrder - b.displayOrder || a.label.localeCompare(b.label));

        if (children.length === 0) {
          return;
        }

        const label = String(item.parentName ?? item.menuName ?? '').trim();
        if (!label) {
          return;
        }

        items.push({
          kind: 'group',
          key: `group-${item.parentId ?? index}`,
          label,
          icon: this.normalizeIcon(item.icon),
          displayOrder,
          children,
        });
        return;
      }

      const label = String(item.menuName ?? item.parentName ?? '').trim();
      const route = this.normalizeRoute(item.route);
      if (!label || !route) {
        return;
      }

      items.push({
        kind: 'link',
        key: `link-${item.id ?? route}`,
        label,
        icon: this.normalizeIcon(item.icon) ?? DEFAULT_MENU_ICON,
        route,
        displayOrder,
      });
    });

    return items.sort((a, b) => a.displayOrder - b.displayOrder || a.label.localeCompare(b.label));
  }

  private normalizeIcon(icon: string | null | undefined): string | null {
    const trimmed = String(icon ?? '').trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private normalizeRoute(route: string | null | undefined): string {
    const trimmed = String(route ?? '').trim();
    if (!trimmed) {
      return '';
    }
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }

  private toDisplayOrder(order: number | null | undefined): number {
    const parsed = Number(order);
    return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
  }

  private readStoredUser(): StoredUserMeta {
    try {
      const raw = globalThis.localStorage?.getItem('pm_current_user');
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as StoredUserMeta) : {};
    } catch {
      return {};
    }
  }
}
