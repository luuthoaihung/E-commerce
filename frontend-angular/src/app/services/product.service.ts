import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product } from '../models/product.model';

export interface ProductCreatePayload {
  name: string;
  price: number;
  stock?: number;
  quantity?: number;
  categoryId: string | number;
  description?: string;
  imageUrl?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly apiUrl = 'http://localhost:8081/products';

  constructor(private readonly http: HttpClient) {}

  getProducts(name?: string, min?: number, max?: number): Observable<any> {
    let params = new HttpParams();
    if (name?.trim()) params = params.set('name', name.trim());
    if (min !== undefined && min !== null) params = params.set('min', String(min));
    if (max !== undefined && max !== null) params = params.set('max', String(max));

    return this.http.get<any>(`${this.apiUrl}/list`, { params });
  }

  getProductById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/info/${id}`);
  }

  // Dùng khi backend @PostMapping("/add") nhận @RequestBody JSON
  addProduct(productData: ProductCreatePayload | Record<string, unknown>): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/add`, productData);
  }

  // Dùng nếu backend có endpoint upload ảnh riêng trả về URL
  uploadProductImage(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<any>('http://localhost:8081/files/upload', formData);
  }

  updateProduct(id: string, product: Partial<Product>): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/edit/${id}`, product);
  }

  deleteProduct(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/delete/${id}`);
  }
}