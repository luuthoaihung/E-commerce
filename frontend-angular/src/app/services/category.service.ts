import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';


  export interface Category {
      id: number | string;
      name: string;
      description?: string;
    }

@Injectable({
  providedIn: 'root'
})

  
  export class CategoryService {
    private apiUrl = 'http://localhost:8081/categories';

    constructor(private http: HttpClient) {}

  getCategories(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/list`);
  }

  createCategory(categoryData: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/add`, categoryData);
  }

  editCategory(id: number | string, categoryData: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/edit/${id}`, categoryData);
  }

  deleteCategory(id: number | string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/delete/${id}`);
  }
}