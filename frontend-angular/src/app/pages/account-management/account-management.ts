import {
  ChangeDetectorRef,
  Component,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, of, Subject, switchMap, takeUntil } from 'rxjs';
import {
  AccountService,
  UpdateProfilePayload,
  UserProfile,
} from '../../services/account.service';

type AccountTab = 'profile' | 'password';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPassword = group.get('newPassword')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!newPassword || !confirmPassword) return null;
  return newPassword === confirmPassword ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-account-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './account-management.html',
  styleUrl: './account-management.css',
})
export class AccountManagementComponent implements OnInit, OnDestroy {
  activeTab: AccountTab = 'profile';

  profileForm!: FormGroup;
  passwordForm!: FormGroup;
  profile: UserProfile | null = null;

  loading = false;
  savingProfile = false;
  savingPassword = false;
  errorMsg = '';
  successMsg = '';

  selectedAvatar: File | null = null;
  avatarPreview: string | null = null;

  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly accountService: AccountService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.profileForm = this.fb.group({
      username: [{ value: '', disabled: true }],
      role: [{ value: '', disabled: true }],
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.email]],
      phone: [''],
      address: [''],
      avatarUrl: [''],
    });

    this.passwordForm = this.fb.group(
      {
        currentPassword: ['', Validators.required],
        newPassword: ['', [Validators.required, Validators.minLength(6)]],
        confirmPassword: ['', Validators.required],
      },
      { validators: passwordMatchValidator }
    );

    if (!this.isBrowser) return;

    this.route.data.pipe(takeUntil(this.destroy$)).subscribe((data) => {
      if (data['tab'] === 'password') {
        this.activeTab = 'password';
      }
    });

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const tab = params.get('tab');
      if (tab === 'password' || tab === 'profile') {
        this.activeTab = tab;
        this.cdr.detectChanges();
      }
    });

    this.loadProfile();
  }

  ngOnDestroy(): void {
    if (this.successTimer !== null) {
      clearTimeout(this.successTimer);
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  switchTab(tab: AccountTab): void {
    this.activeTab = tab;
    this.errorMsg = '';
    this.successMsg = '';
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
    this.cdr.detectChanges();
  }

  private showSuccess(message: string): void {
    if (this.successTimer !== null) {
      clearTimeout(this.successTimer);
    }
    this.successMsg = message;
    this.errorMsg = '';
    this.cdr.detectChanges();
    this.successTimer = setTimeout(() => {
      this.successMsg = '';
      this.cdr.detectChanges();
    }, 3000);
  }

  private extractProfile(res: unknown): UserProfile {
    const anyRes = res as { result?: UserProfile; data?: UserProfile } | null;
    return (anyRes?.result ?? anyRes?.data ?? res ?? {}) as UserProfile;
  }

  private extractUploadedUrl(res: unknown): string | undefined {
    const anyRes = res as { result?: unknown; data?: unknown } | null;
    const raw = anyRes?.result ?? anyRes?.data ?? res;
    if (typeof raw === 'string') return raw;
    if (raw && typeof raw === 'object') {
      const obj = raw as { url?: string; fileUrl?: string };
      return obj.url ?? obj.fileUrl;
    }
    return undefined;
  }

  loadProfile(): void {
    if (!this.isBrowser) return;

    this.loading = true;
    this.errorMsg = '';
    this.cdr.detectChanges();

    this.accountService
      .getMyProfile()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          const data = this.extractProfile(res);
          this.profile = data;

          const roleText =
            data.role ||
            (Array.isArray(data.roles) ? data.roles.join(', ') : '') ||
            'USER';

          this.profileForm.patchValue({
            username: data.username ?? '',
            role: roleText,
            fullName: data.fullName ?? '',
            email: data.email ?? '',
            phone: data.phone ?? '',
            address: data.address ?? '',
            avatarUrl: data.avatarUrl ?? '',
          });

          this.avatarPreview = data.avatarUrl ?? null;
        },
        error: (err) => {
          this.errorMsg =
            err?.status === 401
              ? 'Phiên đăng nhập hết hạn hoặc không hợp lệ.'
              : 'Không tải được thông tin tài khoản.';
        },
      });
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedAvatar = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.avatarPreview = reader.result as string;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  saveProfile(): void {
    if (!this.isBrowser || this.savingProfile) return;

    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile = true;
    this.errorMsg = '';
    this.successMsg = '';
    this.cdr.detectChanges();

    const raw = this.profileForm.getRawValue();
    const basePayload: UpdateProfilePayload = {
      fullName: String(raw.fullName).trim(),
      email: raw.email?.trim() || undefined,
      phone: raw.phone?.trim() || undefined,
      address: raw.address?.trim() || undefined,
      avatarUrl: raw.avatarUrl?.trim() || undefined,
    };

    const uploadThenUpdate$ = this.selectedAvatar
      ? this.accountService.uploadAvatar(this.selectedAvatar).pipe(
          switchMap((uploadRes) => {
            const uploadedUrl = this.extractUploadedUrl(uploadRes);
            return this.accountService.editMyProfile({
              ...basePayload,
              avatarUrl: uploadedUrl ?? basePayload.avatarUrl,
            });
          })
        )
      : of(null).pipe(switchMap(() => this.accountService.editMyProfile(basePayload)));

    uploadThenUpdate$
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.savingProfile = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          const updated = this.extractProfile(res);
          this.profile = { ...this.profile, ...updated };
          this.selectedAvatar = null;
          const nextAvatar = updated.avatarUrl ?? basePayload.avatarUrl ?? null;
          this.avatarPreview = nextAvatar;
          this.profileForm.patchValue({ avatarUrl: nextAvatar ?? '' });
          this.showSuccess('Cập nhật thông tin tài khoản thành công!');
        },
        error: (err) => {
          this.errorMsg =
            err?.error?.message ||
            'Tải ảnh đại diện lên S3 hoặc cập nhật thông tin thất bại.';
        },
      });
  }

  submitPasswordChange(): void {
    if (!this.isBrowser || this.savingPassword) return;

    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword = true;
    this.errorMsg = '';
    this.successMsg = '';
    this.cdr.detectChanges();

    const { currentPassword, newPassword } = this.passwordForm.value;

    this.accountService
      .changePassword({ oldPassword: currentPassword, newPassword })
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.savingPassword = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.passwordForm.reset();
          this.showSuccess('Đổi mật khẩu thành công!');
        },
        error: (err) => {
          this.errorMsg =
            err?.error?.message ||
            'Đổi mật khẩu thất bại, kiểm tra lại mật khẩu hiện tại.';
        },
      });
  }

  showPasswords = {
    current: false,
    newPassword: false,
    confirm: false,
  };

  togglePasswordVisibility(field: 'current' | 'newPassword' | 'confirm'): void {
    this.showPasswords[field] = !this.showPasswords[field];
  }
}