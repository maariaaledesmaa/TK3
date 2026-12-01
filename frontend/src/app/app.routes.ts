import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'torneos' },
  {
    path: 'login',
    canActivate: [guestGuard],
    data: { mode: 'login' },
    loadComponent: () => import('./features/auth/auth-page').then((m) => m.AuthPage),
  },
  {
    path: 'registro',
    canActivate: [guestGuard],
    data: { mode: 'register' },
    loadComponent: () => import('./features/auth/auth-page').then((m) => m.AuthPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: 'perfil', loadComponent: () => import('./features/profile/profile').then((m) => m.Profile) },
      { path: 'participantes', loadComponent: () => import('./features/participants/participants').then((m) => m.Participants) },
      { path: 'torneos', loadComponent: () => import('./features/tournaments/tournament-list').then((m) => m.TournamentList) },
      { path: 'torneos/nuevo', loadComponent: () => import('./features/tournaments/tournament-new').then((m) => m.TournamentNew) },
      { path: 'torneos/:id', loadComponent: () => import('./features/tournaments/tournament-detail').then((m) => m.TournamentDetailPage) },
      { path: 'torneos/:id/combate/:matchId', loadComponent: () => import('./features/tournaments/duel').then((m) => m.Duel) },
      { path: 'practica', loadComponent: () => import('./features/practice/practice').then((m) => m.Practice) },
      { path: 'estadisticas', loadComponent: () => import('./features/stats/stats').then((m) => m.Stats) },
    ],
  },
  { path: '**', redirectTo: 'torneos' },
];
