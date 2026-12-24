import { Routes } from '@angular/router';
import { Login } from './login/login';
import { ProductManagement } from './pages/product-management/product-management';
import { ProductForm } from './pages/product-form/product-form';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { ShopLayoutComponent } from './layouts/shop-layout/shop-layout';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';
import { CategoryManagementComponent } from './pages/category-management/category-management';
import { AccountManagementComponent } from './pages/account-management/account-management';

export const routes: Routes = [
  { path: 'login', component: Login },

  // Khu khách hàng (storefront)
  {
    path: '',
    component: ShopLayoutComponent,
    children: [
      { path: '', loadComponent: () => import('./pages/shop-home/shop-home').then((m) => m.ShopHomeComponent) },
      { path: 'cart', loadComponent: () => import('./pages/cart/cart').then((m) => m.CartComponent) },
    ],
  },

  // Khu quản trị (admin) nằm trong sidebar của AdminLayout
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard, adminGuard],
    children: [
      { path: '', redirectTo: 'products', pathMatch: 'full' },
      { path: 'products', component: ProductManagement },
      { path: 'products/add', component: ProductForm },
      { path: 'products/edit/:id', component: ProductForm },
      { path: 'categories', component: CategoryManagementComponent },
      { path: 'account', component: AccountManagementComponent, data: { tab: 'profile' } },
      { path: 'change-password', component: AccountManagementComponent, data: { tab: 'password' } },
    ],
  },

  // Dự phòng nếu gõ sai URL
  { path: '**', redirectTo: '' },
];