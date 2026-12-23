import {
  ChangeDetectorRef,
  Component,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-product-management',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './product-management.html',
  styleUrl: './product-management.css',
})
export class ProductManagement implements OnInit, OnDestroy {
  products: Product[] = [];
  isLoading = false;
  errorMessage = '';

  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private readonly productService: ProductService,
    public readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.loadProducts();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private extractProducts(res: unknown): Product[] {
    const root = res as { result?: unknown; content?: unknown } | null;
    const payload = root?.result ?? root;

    if (Array.isArray(payload)) {
      return payload as Product[];
    }

    if (payload && typeof payload === 'object') {
      const page = payload as { content?: unknown; items?: unknown; data?: unknown };
      const list = page.content ?? page.items ?? page.data;
      if (Array.isArray(list)) {
        return list as Product[];
      }
    }

    return [];
  }

  loadProducts(): void {
    if (!this.isBrowser) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.productService
      .getProducts()
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          this.products = this.extractProducts(res);
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.products = [];
          this.errorMessage =
            err?.status === 401
              ? 'Phiên đăng nhập hết hạn hoặc không hợp lệ.'
              : 'Không tải được danh sách sản phẩm.';
          this.cdr.detectChanges();
        },
      });
  }

  editProduct(id: string | number | undefined): void {
    if (!id) return;
    this.router.navigate(['/products/edit', id]);
  }

  deleteProduct(id: string | undefined): void {
    if (!this.isBrowser || !id) return;
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này không?')) return;

    this.productService
      .deleteProduct(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          alert('Xóa mềm sản phẩm thành công!');
          this.loadProducts();
        },
        error: () => {
          alert('Lỗi khi xóa sản phẩm!');
        },
      });
  }
}