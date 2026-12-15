import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { Company } from './features/company/company';
import { AddDistributor } from './features/distributor/add-distributor';
import { Distributor } from './features/distributor/distributor';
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
    title: 'ThiranLabs',
  },
  {
    path: 'users',
    component: UserList,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'users/add',
    component: AddUser,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'page-access',
    component: PageAccess,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'product-management',
    component: ProductManagement,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'company',
    component: Company,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'distributor-master',
    component: Distributor,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'distributor-master/add',
    component: AddDistributor,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'distributor-master/edit/:id',
    component: AddDistributor,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'distributors',
    redirectTo: 'distributor-master',
    pathMatch: 'full',
  },
  {
    path: 'distributors/add',
    redirectTo: 'distributor-master/add',
    pathMatch: 'full',
  },
  {
    path: 'distributors/edit/:id',
    redirectTo: 'distributor-master/edit/:id',
    pathMatch: 'full',
  },
  {
    path: 'distributor',
    redirectTo: 'distributor-master',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
