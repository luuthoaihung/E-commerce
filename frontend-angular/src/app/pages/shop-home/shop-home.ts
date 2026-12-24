import {
  ChangeDetectorRef,
  Component,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import { CartService } from '../../services/cart.service';

interface ProductItem {
  id: number | string;
  name: string;
  price: number;
  stock?: number;
  categoryName?: string;
  category?: { name?: string };
  imageUrl?: string;
  description?: string;
}

@Component({
  selector: 'app-shop-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shop-home.html',
  styleUrl: './shop-home.css',
})
export class ShopHomeComponent implements OnInit, OnDestroy {
  products: ProductItem[] = [];
  categories: string[] = ['Tất cả'];
  selectedCategory = 'Tất cả';
  keyword = '';

  loading = false;
  errorMsg = '';
  toastMsg = '';

  private readonly apiUrl = 'http://localhost:8081/products/list';
  private readonly isBrowser: boolean;
  private readonly destroy$ = new Subject<void>();
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly route: ActivatedRoute,
    private readonly cartService: CartService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.keyword = (params.get('q') ?? '').trim();
      this.loadProducts();
    });
  }

  ngOnDestroy(): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.destroy$.next();
    this.destroy$.complete();
  }

  private normalizeProduct(item: ProductItem): ProductItem {
    return {
      ...item,
      categoryName: item.categoryName ?? item.category?.name,
    };
  }

  private extractList(res: unknown): ProductItem[] {
    const anyRes = res as { result?: unknown; data?: unknown; content?: unknown } | null;
    const raw = anyRes?.result ?? anyRes?.data ?? anyRes?.content ?? res;

    let list: ProductItem[] = [];
    if (Array.isArray(raw)) {
      list = raw as ProductItem[];
    } else if (raw && typeof raw === 'object') {
      const obj = raw as { content?: ProductItem[]; items?: ProductItem[] };
      list = obj.content ?? obj.items ?? [];
    }

    return list.map((p) => this.normalizeProduct(p));
  }

  loadProducts(): void {
    this.loading = true;
    this.errorMsg = '';
    this.cdr.detectChanges();

    // Chỉ gửi keyword khi thật sự có giá trị để tránh 400 Bad Request
    const options = this.keyword
      ? { params: new HttpParams().set('keyword', this.keyword) }
      : {};

    this.http
      .get<unknown>(this.apiUrl, options)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res) => {
          const list = this.extractList(res);
          this.products = list;

          const cats = Array.from(
            new Set(
              list
                .map((p) => p.categoryName)
                .filter((c): c is string => Boolean(c && c.trim()))
            )
          );
          this.categories = ['Tất cả', ...cats];
          if (!this.categories.includes(this.selectedCategory)) {
            this.selectedCategory = 'Tất cả';
          }
        },
        error: (err) => {
          const status = err?.status ? `HTTP ${err.status}` : 'Lỗi mạng';
          const backendMsg = err?.error?.message || err?.error?.error || '';
          this.errorMsg = backendMsg
            ? `Không tải được danh sách sản phẩm (${status}: ${backendMsg}).`
            : `Không tải được danh sách sản phẩm (${status}).`;
        },
      });
  }

  get filteredProducts(): ProductItem[] {
    const kw = this.keyword.toLowerCase();
    return this.products.filter((p) => {
      const matchCat =
        this.selectedCategory === 'Tất cả' || p.categoryName === this.selectedCategory;
      const matchKw =
        !kw ||
        p.name.toLowerCase().includes(kw) ||
        (p.description ?? '').toLowerCase().includes(kw);
      return matchCat && matchKw;
    });
  }

  selectCategory(cat: string): void {
    this.selectedCategory = cat;
  }

  addToCart(product: ProductItem): void {
    this.cartService.addItem({
      productId: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      imageUrl: product.imageUrl,
    });

    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastMsg = `Đã thêm "${product.name}" vào giỏ hàng.`;
    this.cdr.detectChanges();

    this.toastTimer = setTimeout(() => {
      this.toastMsg = '';
      this.cdr.detectChanges();
    }, 2000);
  }
}