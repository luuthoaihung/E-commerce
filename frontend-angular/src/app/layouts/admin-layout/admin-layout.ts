import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AccountService, UserProfile } from '../../services/account.service';
import { AvatarStateService } from '../../services/avatar-state.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit, OnDestroy {
  isCollapsed = false;
  isDropdownOpen = false;

  userName = 'Lưu Thoại Hưng';
  userEmail = 'hunggokai@gmail.com';
  avatarUrl: string | null = null;
  avatarLoadFailed = false;

  private readonly destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private accountService: AccountService,
    private avatarState: AvatarStateService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.avatarState.avatarUrl$
      .pipe(takeUntil(this.destroy$))
      .subscribe((url) => {
        this.avatarUrl = url;
        this.avatarLoadFailed = false;
      });

    this.loadUserInfo();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadUserInfo(): void {
    this.accountService
      .getMyProfile()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const anyRes = res as { result?: UserProfile; data?: UserProfile } | null;
          const profile = (anyRes?.result ?? anyRes?.data ?? res ?? {}) as UserProfile;

          if (profile.fullName) this.userName = profile.fullName;
          if (profile.email) this.userEmail = profile.email;
          this.avatarState.setAvatarUrl(profile.avatarUrl ?? null);
        },
        error: () => {
          // Giữ giá trị cache/mặc định nếu chưa tải được profile
        }
      });
  }

  onAvatarError(): void {
    this.avatarLoadFailed = true;
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }

  toggleDropdown(event: Event) {
    event.stopPropagation(); // Ngăn sự kiện nổi bọt
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  // Tự động đóng dropdown khi click ra ngoài màn hình
  @HostListener('document:click')
  onDocumentClick() {
    this.isDropdownOpen = false;
  }

  logout() {
    this.avatarState.clear();
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}