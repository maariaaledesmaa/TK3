import { Component, signal } from '@angular/core';
import { GAMES, GameInfo } from '../../games/game-catalog';
import { GameShell } from '../../games/game-shell';

/** Modo práctica: se juega libremente, sin tocar torneos ni estadísticas (no llama a la API). */
@Component({
  selector: 'app-practice',
  imports: [GameShell],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>🎮 Modo práctica</h1>
          <p class="muted">Entrena los 8 minijuegos. No afecta a ningún torneo ni a las estadísticas.</p>
        </div>
      </div>

      @if (!current()) {
        <div class="grid cols-auto">
          @for (g of games; track g.key) {
            <button type="button" class="card gcard" (click)="play(g)">
              <img [src]="g.cover" [alt]="'Portada de ' + g.name" />
              <strong>{{ g.emoji }} {{ g.name }}</strong>
              <span class="chip">{{ g.skill }}</span>
              <span class="muted small">{{ g.tagline }}</span>
            </button>
          }
        </div>
      } @else if (result() === null) {
        <button type="button" class="btn ghost small" style="margin-bottom:10px" (click)="current.set(null)">← Elegir otro juego</button>
        @for (run of [runId()]; track run) {
          <app-game-shell [game]="current()!.key" [seed]="seed()" (finished)="result.set($event)" />
        }
      } @else {
        <div class="card center">
          <div style="font-size:3rem">🌟</div>
          <h2>Has sacado {{ result() }} puntos en {{ current()!.name }}</h2>
          <div class="row" style="justify-content:center">
            <button type="button" class="btn primary big" (click)="play(current()!)">Jugar otra vez</button>
            <button type="button" class="btn big" (click)="current.set(null); result.set(null)">Elegir otro juego</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .gcard { cursor: pointer; text-align: left; font: inherit; color: inherit; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 12px; transition: transform .12s; }
    .gcard:hover { transform: translateY(-3px); }
    .gcard img { width: 100%; border-radius: 12px; aspect-ratio: 16/10; object-fit: cover; }
  `,
})
export class Practice {
  protected readonly games = GAMES;
  protected readonly current = signal<GameInfo | null>(null);
  protected readonly result = signal<number | null>(null);
  protected readonly seed = signal(1);
  protected readonly runId = signal(0);

  protected play(g: GameInfo): void {
    this.seed.set(Math.floor(Math.random() * 2 ** 31));
    this.result.set(null);
    this.runId.update((n) => n + 1);
    this.current.set(g);
  }
}
