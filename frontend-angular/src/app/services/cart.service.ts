import { Injectable } from '@angular/core';
import { BehaviorSubject, map } from 'rxjs';

export interface CartItem {
  productId: number | string;
  name: string;
  price: number;
  imageUrl?: string;
  quantity: number;
}

const CART_STORAGE_KEY = 'ecommerce_cart_items';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly itemsSubject = new BehaviorSubject<CartItem[]>(this.readStorage());

  readonly items$ = this.itemsSubject.asObservable();
  readonly totalCount$ = this.items$.pipe(
    map((items) => items.reduce((sum, item) => sum + item.quantity, 0))
  );
  readonly subtotal$ = this.items$.pipe(
    map((items) => items.reduce((sum, item) => sum + item.price * item.quantity, 0))
  );

  private readStorage(): CartItem[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  }

  private persist(items: CartItem[]): void {
    this.itemsSubject.next(items);
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Bỏ qua nếu storage bị chặn
    }
  }

  addItem(item: Omit<CartItem, 'quantity'>, qty = 1): void {
    const current = [...this.itemsSubject.value];
    const idx = current.findIndex((i) => i.productId === item.productId);
    if (idx >= 0) {
      current[idx] = { ...current[idx], quantity: current[idx].quantity + qty };
    } else {
      current.push({ ...item, quantity: qty });
    }
    this.persist(current);
  }

  updateQuantity(productId: number | string, quantity: number): void {
    if (quantity <= 0) {
      this.removeItem(productId);
      return;
    }
    const next = this.itemsSubject.value.map((i) =>
      i.productId === productId ? { ...i, quantity } : i
    );
    this.persist(next);
  }

  removeItem(productId: number | string): void {
    this.persist(this.itemsSubject.value.filter((i) => i.productId !== productId));
  }

  clear(): void {
    this.persist([]);
  }
}