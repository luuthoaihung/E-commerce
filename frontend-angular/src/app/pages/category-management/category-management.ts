import {
  ChangeDetectorRef,
  Component,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, Subject, takeUntil } from 'rxjs';
import { Category, CategoryService } from '../../services/category.service';

@Component({
  selector: 'app-category-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './category-management.html',
  styleUrl: './category-management.css',
})
export class CategoryManagementComponent implements OnInit, OnDestroy {
  categories: Category[] = [];
  loading = false;
  submitting = false;
  errorMsg = '';
  successMsg = '';

  showModal = false;
  editingId: number | string | null = null;
  form = { name: '', description: '' };

  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();
  private successTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly categoryService: CategoryService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.loadCategories();
  }

  ngOnDestroy(): void {
    this.clearSuccessTimer();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private clearSuccessTimer(): void {
    if (this.successTimer !== null) {
      clearTimeout(this.successTimer);
      this.successTimer = null;
    }
  }

  private setSuccessMessage(message: string): void {
    this.clearSuccessTimer();
    this.successMsg = message;
    this.cdr.detectChanges();

    this.successTimer = setTimeout(() => {
      this.successMsg = '';
      this.cdr.detectChanges();
    }, 3000);
  }

  private extractCategoryList(res: unknown): Category[] {
    const anyRes = res as {
      result?: unknown;
      content?: unknown;
      items?: unknown;
      data?: unknown;
    } | null;

    const payload = anyRes?.result ?? res;
    if (Array.isArray(payload)) {
      return payload as Category[];
    }

    if (payload && typeof payload === 'object') {
      const p = payload as {
        content?: unknown;
        items?: unknown;
        data?: unknown;
        categories?: unknown;
      };
      const candidate = p.content ?? p.items ?? p.data ?? p.categories;
      if (Array.isArray(candidate)) {
        return candidate as Category[];
      }
    }

    return [];
  }

  loadCategories(): void {
    if (!this.isBrowser) return;

    this.loading = true;
    this.errorMsg = '';
    this.cdr.detectChanges();

    this.categoryService
      .getCategories()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          this.categories = this.extractCategoryList(data);
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.categories = [];
          this.errorMsg =
            err?.status === 401
              ? 'Phiên đăng nhập hết hạn hoặc không hợp lệ.'
              : 'Không tải được danh sách danh mục.';
          this.cdr.detectChanges();
        },
      });
  }

  openCreate(): void {
    this.editingId = null;
    this.form = { name: '', description: '' };
    this.errorMsg = '';
    this.showModal = true;
  }

  openEdit(item: Category): void {
    this.editingId = item.id;
    this.form = {
      name: item.name ?? '',
      description: item.description ?? '',
    };
    this.errorMsg = '';
    this.showModal = true;
  }

  closeModal(): void {
    if (this.submitting) return;
    this.showModal = false;
  }

  save(): void {
    if (!this.isBrowser || this.submitting) return;

    const name = this.form.name.trim();
    if (!name) return;

    this.submitting = true;
    this.errorMsg = '';
    this.cdr.detectChanges();

    const isEdit = this.editingId !== null;
    const description = this.form.description.trim();
    const payload = {
      name,
      description: description || undefined,
    };

    const request$ = isEdit
      ? this.categoryService.editCategory(this.editingId!, payload)
      : this.categoryService.createCategory(payload);

    request$
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.submitting = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.submitting = false;
          this.showModal = false;
          this.editingId = null;
          this.setSuccessMessage(
            isEdit
              ? 'Cập nhật danh mục thành công!'
              : 'Thêm danh mục mới thành công!'
          );
          this.loadCategories();
        },
        error: (err) => {
          this.submitting = false;
          const message =
            err?.error?.message || 'Lưu danh mục thất bại, vui lòng kiểm tra lại!';
          this.errorMsg = message;
          this.cdr.detectChanges();
          alert(message);
        },
      });
  }

  remove(item: Category): void {
    if (!this.isBrowser) return;
    if (!confirm(`Xóa danh mục "${item.name}"?`)) return;

    this.errorMsg = '';
    this.categoryService
      .deleteCategory(item.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.setSuccessMessage(`Đã xóa danh mục "${item.name}".`);
          this.loadCategories();
        },
        error: (err) => {
          const message =
            err?.error?.message ||
            'Không thể xóa danh mục (có thể đang được sản phẩm sử dụng).';
          this.errorMsg = message;
          this.cdr.detectChanges();
          alert(message);
        },
      });
  }
}