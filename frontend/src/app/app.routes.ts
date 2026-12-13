import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { Company } from './features/company/company';
import { Login } from './features/login/login';
import { PageAccess } from './features/page-access/page-access';
import { ProductManagement } from './features/product-management/product-management';
import { AddUser } from './features/users/add-user';
import { UserList } from './features/users/user-list';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard],
    title: 'Sign in · ProductMangement',
  },
  {
    path: 'users',
    component: UserList,
    canActivate: [authGuard],
    title: 'User List · ProductMangement',
  },
  {
    path: 'users/add',
    component: AddUser,
    canActivate: [authGuard],
    title: 'Add User · ProductMangement',
  },
  {
    path: 'page-access',
    component: PageAccess,
    canActivate: [authGuard],
    title: 'Page Access · ProductMangement',
  },
  {
    path: 'product-management',
    component: ProductManagement,
    canActivate: [authGuard],
    title: 'Product Management · ProductMangement',
  },
  {
    path: 'company',
    component: Company,
    canActivate: [authGuard],
    title: 'Company Details · ProductMangement',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
