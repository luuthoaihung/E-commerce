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
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { Category, CategoryService } from '../../services/category.service';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
})
export class ProductForm implements OnInit, OnDestroy {
  productForm!: FormGroup;
  isEditMode = false;
  productId: string | null = null;
  categories: Category[] = [];

  selectedFile: File | null = null;
  imagePreview: string | null = null;
  isLoading = false;

  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly fb: FormBuilder,
    private readonly productService: ProductService,
    private readonly categoryService: CategoryService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.productForm = this.fb.group({
      name: ['', Validators.required],
      price: [0, [Validators.required, Validators.min(0)]],
      stockQuantity: [0, [Validators.required, Validators.min(0)]],
      categoryId: ['', Validators.required],
      imageUrl: [''],
    });

    if (!this.isBrowser) return;

    this.loadCategories();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode = true;
      this.productId = id;
      this.loadProductDetail(id);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private extractList(res: unknown): Category[] {
    const anyRes = res as { result?: unknown } | null;
    const payload = anyRes?.result ?? res;

    if (Array.isArray(payload)) return payload as Category[];
    if (payload && typeof payload === 'object') {
      const p = payload as { content?: unknown; items?: unknown; data?: unknown };
      const list = p.content ?? p.items ?? p.data;
      if (Array.isArray(list)) return list as Category[];
    }
    return [];
  }

  loadCategories(): void {
    this.categoryService
      .getCategories()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.categories = this.extractList(res);
          this.cdr.detectChanges();
        },
        error: () => {
          this.categories = [];
          this.cdr.detectChanges();
        },
      });
  }

  private loadProductDetail(id: string): void {
    this.isLoading = true;
    this.productService
      .getProductById(id)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          const item = (res?.result ?? res) as {
            name?: string;
            price?: number;
            stockQuantity?: number;
            categoryId?: string | number;
            imageUrl?: string;
          };
          this.productForm.patchValue({
            name: item?.name ?? '',
            price: item?.price ?? 0,
            stockQuantity: item?.stockQuantity ?? 0,
            categoryId: item?.categoryId ?? '',
            imageUrl: item?.imageUrl ?? '',
          });
          if (item?.imageUrl) {
            this.imagePreview = item.imageUrl;
          }
        },
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedFile = file;

    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview = reader.result as string;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
  }

  onSubmit(): void {
    if (!this.isBrowser || this.isLoading) return;

    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      alert('Vui lòng điền đầy đủ thông tin hợp lệ!');
      return;
    }

    this.isLoading = true;
    this.cdr.detectChanges();

    const raw = this.productForm.value;
    const basePayload = {
      name: String(raw.name).trim(),
      price: Number(raw.price),
      stockQuantity: Number(raw.stockQuantity),
      categoryId: raw.categoryId,
    };

    // Nếu có chọn ảnh mới và backend có endpoint upload riêng (như uploadProductImage trong ProductService):
    if (this.selectedFile) {
      this.productService
        .uploadProductImage(this.selectedFile)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (uploadRes) => {
            const imageUrl =
              uploadRes?.result?.url ??
              uploadRes?.result ??
              uploadRes?.url ??
              raw.imageUrl ??
              '';
            this.submitProductJson({ ...basePayload, imageUrl });
          },
          error: (err) => {
            this.isLoading = false;
            this.cdr.detectChanges();
            console.error('Lỗi upload ảnh sản phẩm:', err);
            alert('Tải ảnh lên thất bại!');
          },
        });
      return;
    }

    this.submitProductJson({
      ...basePayload,
      imageUrl: raw.imageUrl || undefined,
    });
  }

  private submitProductJson(payload: Record<string, unknown>): void {
    const request$ =
      this.isEditMode && this.productId
        ? this.productService.updateProduct(this.productId, payload as any)
        : this.productService.addProduct(payload);

    request$
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          alert(
            this.isEditMode
              ? 'Cập nhật sản phẩm thành công!'
              : 'Thêm sản phẩm thành công!'
          );
          this.router.navigate(['/products']);
        },
        error: (err) => {
          console.error('Lỗi khi lưu sản phẩm:', err);
          alert(
            err?.error?.message ||
              (this.isEditMode
                ? 'Cập nhật sản phẩm thất bại!'
                : 'Thêm sản phẩm thất bại!')
          );
        },
      });
  }

  onCancel(): void {
    if (confirm('Bạn có chắc muốn hủy? Mọi thay đổi sẽ không được lưu.')) {
      this.router.navigate(['/products']);
    }
  }

  removeImage(): void {
    this.selectedFile = null;
    this.imagePreview = null;
    this.productForm.patchValue({ imageUrl: '' });
  }

  clearZeroOnFocus(controlName: 'price' | 'stockQuantity'): void {
    const control = this.productForm.get(controlName);
    if (!control) return;

    if (control.value === 0 || control.value === '0') {
      control.setValue(null, { emitEvent: false });
    }
  }
}