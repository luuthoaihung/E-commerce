import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ApiResponse<T> {
  code?: number;
  message?: string;
  result: T;
}

export interface UserProfile {
  id?: string | number;
  username?: string;
  email?: string;
  fullName?: string;
  phone?: string;
  address?: string;
  role?: string;
  roles?: string[];
  avatarUrl?: string;
}

export interface UpdateProfilePayload {
  fullName: string;
  email?: string;
  phone?: string;
  address?: string;
  avatarUrl?: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

@Injectable({
  providedIn: 'root',
})
export class AccountService {
  private readonly baseUrl = 'http://localhost:8081';
  private readonly apiUrl = `${this.baseUrl}/users`;

  constructor(private readonly http: HttpClient) {}

  getMyProfile(): Observable<ApiResponse<UserProfile>> {
    return this.http.get<ApiResponse<UserProfile>>(`${this.apiUrl}/my-info`);
  }

  editMyProfile(payload: UpdateProfilePayload): Observable<ApiResponse<UserProfile>> {
    return this.http.put<ApiResponse<UserProfile>>(`${this.apiUrl}/edit-profile`, payload);
  }

  changePassword(payload: ChangePasswordPayload): Observable<ApiResponse<string>> {
    return this.http.put<ApiResponse<string>>(`${this.apiUrl}/change-password`, payload);
  }

  uploadAvatar(file: File): Observable<ApiResponse<string | { url?: string; fileUrl?: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ApiResponse<string | { url?: string; fileUrl?: string }>>(
      `${this.baseUrl}/files/upload`,
      formData
    );
  }
}