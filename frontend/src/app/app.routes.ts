import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { Company } from './features/company/company';
import { AddDistributor } from './features/distributor/add-distributor';
import { Distributor } from './features/distributor/distributor';
import { StockInward } from './features/inventory/stock-inward';
import { StockOutward } from './features/inventory/stock-outward';
import { Login } from './features/login/login';
import { PageAccess } from './features/page-access/page-access';
import { ProductManagement } from './features/product-management/product-management';
import { StickerGenaration } from './features/sticker-genaration/sticker-genaration';
import { StickerGenerationList } from './features/sticker-genaration/sticker-generation-list';
import { StockReport } from './features/stock-report/stock-report';
import { AddUser } from './features/users/add-user';
import { UserList } from './features/users/user-list';
import { AvailableStocks } from './features/available-stocks/available-stocks';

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
    path: 'stock-inward',
    component: StockInward,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'stock-outward',
    component: StockOutward,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'inventory/import',
    component: StockInward,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'inventory/export',
    component: StockOutward,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'inventory',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'stock-import',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'import-stock',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'inward',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'stock-export',
    redirectTo: 'stock-outward',
    pathMatch: 'full',
  },
  {
    path: 'export-stock',
    redirectTo: 'stock-outward',
    pathMatch: 'full',
  },
  {
    path: 'outward',
    redirectTo: 'stock-outward',
    pathMatch: 'full',
  },
  {
    path: 'stock-transaction',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'stock-transactions',
    redirectTo: 'stock-inward',
    pathMatch: 'full',
  },
  {
    path: 'stock-report',
    component: StockReport,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'stock-reports',
    redirectTo: 'stock-report',
    pathMatch: 'full',
  },
  {
    path: 'reports/stock',
    redirectTo: 'stock-report',
    pathMatch: 'full',
  },
  {
    path: 'distributor',
    redirectTo: 'distributor-master',
    pathMatch: 'full',
  },
  {
    path: 'available-stocks',
    component: AvailableStocks,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'sticker-generation',
    component: StickerGenaration,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'sticker-generation/list',
    component: StickerGenerationList,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'sticker-genaration',
    component: StickerGenaration,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: 'sticker-genaration/list',
    component: StickerGenerationList,
    canActivate: [authGuard],
    title: 'ThiranLabs',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
