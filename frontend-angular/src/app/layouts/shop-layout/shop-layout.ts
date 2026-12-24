import {
  Component,
  ElementRef,
  HostListener,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, Subject, takeUntil } from 'rxjs';
import { CartService } from '../../services/cart.service';
import { AvatarStateService } from '../../services/avatar-state.service';
import { AuthService } from '../../services/auth.service';

interface UserInfo {
  fullName?: string;
  name?: string;
  username?: string;
  email?: string;
  role?: string;
  roles?: string[];
  avatarUrl?: string;
}

function decodeJwtPayload(token: string | null): Record<string, unknown> | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function pickUserObject(raw: unknown): UserInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const nested =
    (obj['result'] && typeof obj['result'] === 'object' ? obj['result'] : null) ??
    (obj['data'] && typeof obj['data'] === 'object' ? obj['data'] : null) ??
    (obj['user'] && typeof obj['user'] === 'object' ? obj['user'] : null);

  return (nested ?? obj) as UserInfo;
}

function extractRolesFromPayload(payload: Record<string, unknown> | null): string[] {
  if (!payload) return [];
  const raw: string[] = [];

  const role = payload['role'];
  const roles = payload['roles'];
  const authorities = payload['authorities'];
  const scope = payload['scope'];

  if (typeof role === 'string') raw.push(role);
  if (Array.isArray(roles)) raw.push(...roles.filter((r): r is string => typeof r === 'string'));
  else if (typeof roles === 'string') raw.push(roles);

  if (Array.isArray(authorities)) {
    for (const a of authorities) {
      if (typeof a === 'string') raw.push(a);
      else if (
        a &&
        typeof a === 'object' &&
        typeof (a as { authority?: unknown }).authority === 'string'
      ) {
        raw.push((a as { authority: string }).authority);
      }
    }
  }
  if (typeof scope === 'string') raw.push(...scope.split(/\s+/));

  return raw.map((r) => r.replace(/^ROLE_/i, '').trim().toUpperCase());
}

@Component({
  selector: 'app-shop-layout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterOutlet],
  templateUrl: './shop-layout.html',
  styleUrl: './shop-layout.css',
})
export class ShopLayoutComponent implements OnInit, OnDestroy {
  searchQuery = '';
  cartCount = 0;
  avatarUrl: string | null = null;
  isLoggedIn = false;
  isAdmin = false;
  menuOpen = false;

  userName = 'Khách hàng';
  userEmail = '';

  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();
  private fetchedProfile = false;

  constructor(
    private readonly cartService: CartService,
    private readonly avatarState: AvatarStateService,
    private readonly authService: AuthService,
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly hostRef: ElementRef<HTMLElement>,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.cartService.totalCount$
      .pipe(takeUntil(this.destroy$))
      .subscribe((count) => (this.cartCount = count));

    this.avatarState.avatarUrl$
      .pipe(takeUntil(this.destroy$))
      .subscribe((url) => (this.avatarUrl = url));

    this.syncAuthState();

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.menuOpen = false;
        this.syncAuthState();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.menuOpen) return;
    const target = event.target as Node | null;
    if (target && !this.hostRef.nativeElement.contains(target)) {
      this.menuOpen = false;
    }
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen = !this.menuOpen;
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  private syncAuthState(): void {
    if (!this.isBrowser) return;
    const token = localStorage.getItem('token');
    this.isLoggedIn = Boolean(token && token.trim() !== '');

    if (!this.isLoggedIn) {
      this.isAdmin = false;
      this.userName = 'Khách hàng';
      this.userEmail = '';
      this.fetchedProfile = false;
      return;
    }

    const payload = decodeJwtPayload(token);
    const roles = [...extractRolesFromPayload(payload)];

    let storageUser: UserInfo | null = null;
    try {
      const rawUser = localStorage.getItem('user');
      if (rawUser) {
        storageUser = pickUserObject(JSON.parse(rawUser));
        if (storageUser?.role) {
          roles.push(storageUser.role.replace(/^ROLE_/i, '').toUpperCase());
        }
        if (Array.isArray(storageUser?.roles)) {
          roles.push(...storageUser.roles.map((r) => r.replace(/^ROLE_/i, '').toUpperCase()));
        }
      }
    } catch {
      // Bỏ qua lỗi parse
    }

    const tokenName =
      (typeof payload?.['fullName'] === 'string' && payload['fullName']) ||
      (typeof payload?.['name'] === 'string' && payload['name']) ||
      (typeof payload?.['preferred_username'] === 'string' && payload['preferred_username']) ||
      (typeof payload?.['sub'] === 'string' && !payload['sub'].includes('@') && payload['sub']) ||
      '';

    const tokenEmail =
      (typeof payload?.['email'] === 'string' && payload['email']) ||
      (typeof payload?.['sub'] === 'string' && payload['sub'].includes('@') && payload['sub']) ||
      '';

    this.isAdmin = roles.includes('ADMIN');
    this.userName =
      storageUser?.fullName ||
      storageUser?.name ||
      tokenName ||
      storageUser?.username ||
      (this.isAdmin ? 'Quản Trị Viên Hệ Thống' : 'Khách hàng');
    this.userEmail = storageUser?.email || tokenEmail || '';

    if (storageUser?.avatarUrl && !this.avatarUrl) {
      this.avatarState.setAvatarUrl(storageUser.avatarUrl);
    }

    // Nếu localStorage/JWT chưa có email thì lấy 1 lần từ backend
    if (!this.userEmail && !this.fetchedProfile) {
      this.fetchedProfile = true;
      this.http
        .get<unknown>('http://localhost:8081/users/me')
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (res) => {
            const info = pickUserObject(res);
            if (!info) return;
            if (info.fullName || info.name || info.username) {
              this.userName = info.fullName || info.name || info.username || this.userName;
            }
            if (info.email) {
              this.userEmail = info.email;
            }
            if (info.avatarUrl) {
              this.avatarState.setAvatarUrl(info.avatarUrl);
            }
            localStorage.setItem('user', JSON.stringify(info));
          },
          error: () => {
            // Bỏ qua nếu backend không có endpoint /users/me
          },
        });
    }
  }

  onSearch(): void {
    this.router.navigate(['/'], {
      queryParams: { q: this.searchQuery.trim() || null },
    });
  }

  logout(): void {
    this.menuOpen = false;
    const cleanupAndRedirect = () => {
      this.avatarState.clear();
      if (this.isBrowser) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
      this.isLoggedIn = false;
      this.isAdmin = false;
      this.userName = 'Khách hàng';
      this.userEmail = '';
      this.fetchedProfile = false;
      this.router.navigate(['/login']);
    };

    try {
      const result: unknown = (this.authService.logout as () => unknown)();
      const obs = result as {
        subscribe?: (o: { next?: () => void; error?: () => void }) => void;
      } | null;

      if (obs && typeof obs.subscribe === 'function') {
        obs.subscribe({ next: cleanupAndRedirect, error: cleanupAndRedirect });
        return;
      }
    } catch {
      // Vẫn dọn session local
    }
    cleanupAndRedirect();
  }
}