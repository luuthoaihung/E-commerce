import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const AVATAR_STORAGE_KEY = 'ecommerce_user_avatar_url';

@Injectable({ providedIn: 'root' })
export class AvatarStateService {
  private readonly avatarUrlSubject = new BehaviorSubject<string | null>(
    this.readInitialAvatar()
  );

  readonly avatarUrl$ = this.avatarUrlSubject.asObservable();

  private readInitialAvatar(): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(AVATAR_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  setAvatarUrl(url: string | null | undefined): void {
    const normalized = url?.trim() || null;
    this.avatarUrlSubject.next(normalized);
    try {
      if (typeof localStorage === 'undefined') return;
      if (normalized) {
        localStorage.setItem(AVATAR_STORAGE_KEY, normalized);
      } else {
        localStorage.removeItem(AVATAR_STORAGE_KEY);
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }

  clear(): void {
    this.setAvatarUrl(null);
  }
}