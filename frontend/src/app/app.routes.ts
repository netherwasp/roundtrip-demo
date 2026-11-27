import { Routes } from '@angular/router';
import { Login } from './components/page/login/login';
import { Registration } from './components/page/registration/registration';
import { Dashboard } from './components/page/dashboard/dashboard';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: 'register', component: Registration },
  { path: 'dashboard', component: Dashboard },
  { path: '**', pathMatch: 'full', redirectTo: 'login' },
];
