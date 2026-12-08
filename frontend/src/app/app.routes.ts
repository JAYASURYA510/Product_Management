import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { Login } from './features/login/login';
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
    path: '**',
    redirectTo: 'login',
  },
];
