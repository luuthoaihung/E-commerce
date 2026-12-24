import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';

function decodeJwtPayload(token: string): Record<string, unknown> | null {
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

function collectRolesFromPayload(payload: Record<string, unknown> | null): string[] {
  if (!payload) return [];

  const roles: string[] = [];
  const role = payload['role'];
  const rolesField = payload['roles'];
  const authorities = payload['authorities'];
  const scope = payload['scope'];

  if (typeof role === 'string') roles.push(role);
  if (Array.isArray(rolesField)) {
    for (const r of rolesField) {
      if (typeof r === 'string') roles.push(r);
    }
  } else if (typeof rolesField === 'string') {
    roles.push(rolesField);
  }

  if (Array.isArray(authorities)) {
    for (const a of authorities) {
      if (typeof a === 'string') roles.push(a);
      else if (a && typeof a === 'object' && typeof (a as { authority?: unknown }).authority === 'string') {
        roles.push((a as { authority: string }).authority);
      }
    }
  }

  if (typeof scope === 'string') {
    roles.push(...scope.split(/\s+/));
  }

  return roles.map((r) => r.replace(/^ROLE_/i, '').trim().toUpperCase());
}

export const adminGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const token = localStorage.getItem('token');
  if (!token || token.trim() === '') {
    router.navigate(['/login'], { queryParams: { returnUrl: state.url } });
    return false;
  }

  const payload = decodeJwtPayload(token);
  const roles = collectRolesFromPayload(payload);

  // Dự phòng nếu backend lưu thêm user object trong localStorage
  try {
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      const parsedUser = JSON.parse(rawUser) as Record<string, unknown>;
      roles.push(...collectRolesFromPayload(parsedUser));
    }
  } catch {
    // Bỏ qua nếu JSON lỗi
  }

  if (roles.includes('ADMIN')) {
    return true;
  }

  router.navigate(['/']);
  return false;
};