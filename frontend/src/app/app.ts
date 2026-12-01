import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { emojiOf } from './core/avatars';
import { AuthService } from './core/auth.service';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.isLoggedIn()) {
      <header class="top">
        <a class="brand" routerLink="/torneos">🍵 <span>TK3 · KO Cozy</span></a>
        <nav>
          <a routerLink="/torneos" routerLinkActive="on">🏆 Torneos</a>
          <a routerLink="/participantes" routerLinkActive="on">👥 Participantes</a>
          <a routerLink="/estadisticas" routerLinkActive="on">📊 Estadísticas</a>
          <a routerLink="/practica" routerLinkActive="on">🎮 Practicar</a>
        </nav>
        <div class="me">
          <a class="who" routerLink="/perfil" title="Mi perfil">
            <span class="av">{{ emoji(auth.user()?.avatar) }}</span>
            <span class="nm">{{ auth.user()?.display_name }}</span>
          </a>
          <button type="button" class="btn small ghost" (click)="auth.logout()">Salir</button>
        </div>
      </header>
    }

    <router-outlet />

    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class.error]="t.kind === 'error'" (click)="toast.dismiss(t.id)">
          {{ t.kind === 'ok' ? '✅' : '⚠️' }} {{ t.text }}
        </div>
      }
    </div>
  `,
  styles: `
    .top { position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 22px;
      padding: 10px 22px; background: rgba(255, 247, 236, .92); backdrop-filter: blur(6px); border-bottom: 2px solid var(--line); }
    .brand { font-weight: 800; font-size: 1.2rem; text-decoration: none; color: var(--ink); }
    nav { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; }
    nav a { text-decoration: none; color: var(--ink); font-weight: 700; padding: 6px 13px; border-radius: 999px; }
    nav a:hover { background: var(--peach); }
    nav a.on { background: var(--primary); color: #fff; }
    .me { display: flex; align-items: center; gap: 8px; }
    .who { display: flex; align-items: center; gap: 8px; text-decoration: none; color: var(--ink); font-weight: 700; }
    .av { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--honey); font-size: 1.15rem; }
    .toasts { position: fixed; top: 74px; right: 16px; z-index: 100; display: flex; flex-direction: column; gap: 8px; max-width: min(380px, 92vw); }
    .toast { background: #fff; border: 2px solid var(--sage); border-radius: 14px; padding: 10px 14px; box-shadow: var(--shadow); cursor: pointer; font-weight: 600; }
    .toast.error { border-color: var(--danger); }
    @media (max-width: 720px) { .nm { display: none; } .top { padding: 8px 12px; } }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly toast = inject(ToastService);
  protected readonly emoji = emojiOf;
}
