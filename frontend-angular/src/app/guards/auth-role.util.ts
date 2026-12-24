export function decodeJwtPayload(token: string | null): Record<string, unknown> | null {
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

export function extractRoles(payload: Record<string, unknown> | null, userJson?: string | null): string[] {
  const raw: string[] = [];

  if (payload) {
    const keys = ['role', 'roles', 'authorities', 'scope'] as const;
    for (const k of keys) {
      const val = payload[k];
      if (typeof val === 'string') raw.push(val);
      else if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === 'string') raw.push(item);
          else if (item && typeof item === 'object' && typeof (item as { authority?: unknown }).authority === 'string') {
            raw.push((item as { authority: string }).authority);
          }
        }
      }
    }
  }

  if (userJson) {
    try {
      const parsed = JSON.parse(userJson) as Record<string, unknown>;
      const nested =
        (parsed['result'] as Record<string, unknown> | undefined) ??
        (parsed['data'] as Record<string, unknown> | undefined) ??
        (parsed['user'] as Record<string, unknown> | undefined) ??
        parsed;

      if (typeof nested['role'] === 'string') raw.push(nested['role']);
      if (Array.isArray(nested['roles'])) {
        raw.push(...nested['roles'].filter((r): r is string => typeof r === 'string'));
      }
    } catch {
      // Bỏ qua lỗi parse
    }
  }

  return raw
    .flatMap((r) => r.split(/[\s,]+/))
    .map((r) => r.replace(/^ROLE_/i, '').trim().toUpperCase())
    .filter(Boolean);
}

export function isAdminSession(token: string | null, userJson?: string | null): boolean {
  const roles = extractRoles(decodeJwtPayload(token), userJson);
  return roles.includes('ADMIN');
}