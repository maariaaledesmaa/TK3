import { Component, input, output } from '@angular/core';

/** Estados de carga y error reutilizables en todas las pantallas. */
@Component({
  selector: 'app-status',
  template: `
    @if (loading()) {
      <div class="box"><span class="spin">🧶</span> Cargando…</div>
    } @else if (error()) {
      <div class="box err">
        <p>⚠️ {{ error() }}</p>
        <button type="button" class="btn small" (click)="retry.emit()">Reintentar</button>
      </div>
    }
  `,
  styles: `
    .box { text-align: center; padding: 30px 16px; color: var(--ink-soft); font-weight: 700; }
    .box.err { color: var(--danger); }
    .spin { display: inline-block; animation: rot 1.2s linear infinite; }
    @keyframes rot { to { transform: rotate(360deg); } }
  `,
})
export class Status {
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();
}
