import { Routes } from '@angular/router';
import { precisaEntrar } from './core/sessao';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./entrar/entrar').then((m) => m.Entrar) },
  { path: 'perfil', canActivate: [precisaEntrar], loadComponent: () => import('./perfil/perfil').then((m) => m.Perfil) },
  { path: '', pathMatch: 'full', canActivate: [precisaEntrar], loadComponent: () => import('./hoje/hoje').then((m) => m.Hoje) },
  { path: '**', redirectTo: '' },
];
