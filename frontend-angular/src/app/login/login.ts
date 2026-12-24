import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { isAdminSession } from '../guards/auth-role.util';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  username = '';
  password = '';
  errorMessage = '';
  loading = false;

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router
  ) {}

  onLogin(): void {
    this.errorMessage = '';

    const trimmedUsername = this.username.trim();
    if (!trimmedUsername || !this.password) {
      this.errorMessage = 'Sai tài khoản hoặc mật khẩu.';
      return;
    }

    this.loading = true;
    this.authService.login({ username: trimmedUsername, password: this.password }).subscribe({
      next: () => {
        this.loading = false;
        const token = localStorage.getItem('token');
        const userJson = localStorage.getItem('user');

        if (isAdminSession(token, userJson)) {
          this.router.navigate(['/admin/products'], { replaceUrl: true });
        } else {
          this.router.navigate(['/'], { replaceUrl: true });
        }
      },
      error: (err) => {
        this.loading = false;
        console.error(err);

        if (err?.status === 401 || err?.status === 403 || err?.status === 400) {
          this.errorMessage = 'Sai tài khoản hoặc mật khẩu.';
        } else {
          this.errorMessage =
            err?.error?.message || 'Sai tài khoản hoặc mật khẩu, vui lòng kiểm tra lại!';
        }
      },
    });
  }
}