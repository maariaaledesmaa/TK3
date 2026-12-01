import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/errors';
import { Match, TournamentDetail } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { TournamentService } from '../../core/tournament.service';
import { GAMES, GameKey, gameInfo } from '../../games/game-catalog';
import { GameShell } from '../../games/game-shell';
import { Avatar } from '../../shared/avatar';
import { Status } from '../../shared/status';

type Stage = 'setup' | 'p1' | 'handoff' | 'p2' | 'result';
type Mode = 'competicion' | 'manual';

/**
 * Resolver un combate. MODO COMPETICIÓN: ambos juegan el mismo minijuego (misma semilla) por turnos;
 * el resultado solo se envía a la API cuando el usuario lo CONFIRMA (se puede descartar y repetir).
 * MODO MANUAL: se elige directamente al ganador.
 */
@Component({
  selector: 'app-duel',
  imports: [RouterLink, Avatar, Status, GameShell],
  template: `
    <div class="page" style="max-width:900px">
      <app-status [loading]="loading()" [error]="error()" (retry)="load()" />

      @if (match(); as m) {
        <div class="page-head">
          <div>
            <a [routerLink]="['/torneos', id()]" class="muted small">← Volver al cuadro</a>
            <h1>⚔️ {{ t()?.name }}</h1>
          </div>
        </div>

        @if (m.status === 'resuelto' || !m.player1 || !m.player2 || t()?.status !== 'en_curso') {
          <div class="card empty">
            <span class="big-emoji">🔒</span>
            Este combate no se puede resolver ahora (ya tiene resultado, no está listo o el torneo está cerrado).
            <div style="margin-top:14px"><a class="btn" [routerLink]="['/torneos', id()]">Volver al cuadro</a></div>
          </div>
        } @else {
          <div class="card vs">
            <div class="pl"><app-avatar [logo]="m.player1.logo" [size]="64" /><strong>{{ m.player1.nick }}</strong>@if (stage() === 'result') { <span class="score">{{ s1() }}</span> }</div>
            <div class="vsmark">VS</div>
            <div class="pl"><app-avatar [logo]="m.player2.logo" [size]="64" /><strong>{{ m.player2.nick }}</strong>@if (stage() === 'result') { <span class="score">{{ s2() }}</span> }</div>
          </div>

          @if (stage() === 'setup') {
            <div class="row" style="margin:16px 0">
              <button type="button" class="btn small" [class.primary]="mode() === 'competicion'" (click)="mode.set('competicion')">🎮 Competición (minijuego)</button>
              <button type="button" class="btn small" [class.primary]="mode() === 'manual'" (click)="mode.set('manual')">✍️ Registrar ganador a mano</button>
            </div>

            @if (mode() === 'competicion') {
              <p class="muted">Elige el minijuego del duelo. Ambos jugarán el mismo reto, uno detrás de otro.</p>
              <div class="grid cols-auto">
                @for (g of games; track g.key) {
                  <button type="button" class="card gcard" [class.sel]="chosen() === g.key" (click)="chosen.set(g.key)">
                    <img [src]="g.cover" [alt]="'Portada de ' + g.name" />
                    <strong>{{ g.emoji }} {{ g.name }}</strong>
                    <span class="muted small">{{ g.skill }}</span>
                  </button>
                }
              </div>
              <div class="row" style="margin-top:16px">
                <button type="button" class="btn" (click)="randomGame()">🎲 Al azar</button>
                <button type="button" class="btn primary big" [disabled]="!chosen()" (click)="start()">¡A jugar!</button>
              </div>
            } @else {
              <div class="card">
                <p>¿Quién ha ganado el combate?</p>
                <div class="row">
                  <button type="button" class="btn big" [disabled]="busy()" (click)="registerManual(m.player1.id)">🏅 {{ m.player1.nick }}</button>
                  <button type="button" class="btn big" [disabled]="busy()" (click)="registerManual(m.player2.id)">🏅 {{ m.player2.nick }}</button>
                </div>
              </div>
            }
          }

          @switch (stage()) {
            @case ('p1') {
              <app-game-shell [game]="chosen()!" [seed]="seed()" [playerLabel]="'Turno de ' + m.player1.nick" (finished)="s1.set($event); stage.set('handoff')" />
            }
            @case ('handoff') {
              <div class="card center">
                <div class="big-emoji" style="font-size:3rem">🔄</div>
                <h2>{{ m.player1.nick }} ha sacado {{ s1() }} puntos</h2>
                <p class="muted">Pasa el control a <strong>{{ m.player2.nick }}</strong>. Tendrá exactamente el mismo reto.</p>
                <button type="button" class="btn primary big" (click)="stage.set('p2')">Listo, {{ m.player2.nick }}</button>
              </div>
            }
            @case ('p2') {
              <app-game-shell [game]="chosen()!" [seed]="seed()" [playerLabel]="'Turno de ' + m.player2.nick" (finished)="s2.set($event); stage.set('result')" />
            }
            @case ('result') {
              <div class="card center">
                @if (tie()) {
                  <h2>🤝 ¡Empate a {{ s1() }}!</h2>
                  <p class="muted">En un KO no puede haber empate: hay que repetir el duelo.</p>
                  <button type="button" class="btn primary big" (click)="replay()">Repetir duelo</button>
                } @else {
                  <h2>🏅 Gana {{ winnerNick() }}</h2>
                  <p class="muted">{{ chosenInfo()?.name }} · {{ s1() }} – {{ s2() }}. Todavía no es oficial: confírmalo para guardarlo en el torneo.</p>
                  <div class="row" style="justify-content:center">
                    <button type="button" class="btn sage big" [disabled]="busy()" (click)="confirm()">✅ Confirmar resultado oficial</button>
                    <button type="button" class="btn big" [disabled]="busy()" (click)="replay()">↩️ Descartar y repetir</button>
                  </div>
                }
              </div>
            }
          }
        }
      }
    </div>
  `,
  styles: `
    .vs { display: flex; align-items: center; justify-content: space-around; gap: 10px; }
    .pl { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 110px; }
    .vsmark { font-weight: 900; font-size: 1.6rem; color: var(--primary); }
    .score { font-size: 1.6rem; font-weight: 900; }
    .gcard { cursor: pointer; text-align: left; font: inherit; color: inherit; display: flex; flex-direction: column; gap: 4px; padding: 10px; }
    .gcard img { width: 100%; border-radius: 12px; aspect-ratio: 16/10; object-fit: cover; }
    .gcard.sel { border-color: var(--primary); box-shadow: 0 0 0 4px rgba(224, 122, 95, .25); }
  `,
})
export class Duel {
  private readonly api = inject(TournamentService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly matchId = input.required<string>();

  protected readonly games = GAMES;
  protected readonly t = signal<TournamentDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly mode = signal<Mode>('competicion');
  protected readonly stage = signal<Stage>('setup');
  protected readonly chosen = signal<GameKey | null>(null);
  protected readonly seed = signal(1);
  protected readonly s1 = signal(0);
  protected readonly s2 = signal(0);

  protected readonly match = computed<Match | null>(() => {
    const mid = Number(this.matchId());
    for (const r of this.t()?.rounds ?? []) {
      const m = r.matches.find((x) => x.id === mid);
      if (m) return m;
    }
    return null;
  });
  protected readonly tie = computed(() => this.s1() === this.s2());
  protected readonly chosenInfo = computed(() => (this.chosen() ? gameInfo(this.chosen()!) : null));
  protected readonly winnerNick = computed(() => {
    const m = this.match();
    return this.s1() > this.s2() ? m?.player1?.nick : m?.player2?.nick;
  });

  constructor() {
    effect(() => {
      this.id();
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get(Number(this.id())).subscribe({
      next: (d) => {
        this.t.set(d);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected randomGame(): void {
    this.chosen.set(GAMES[Math.floor(Math.random() * GAMES.length)].key);
  }

  protected start(): void {
    this.seed.set(Math.floor(Math.random() * 2 ** 31));
    this.stage.set('p1');
  }

  protected replay(): void {
    this.s1.set(0);
    this.s2.set(0);
    this.start();
  }

  /** Solo aquí se habla con la API: el resultado es oficial cuando el usuario lo confirma. */
  protected confirm(): void {
    const m = this.match();
    const game = this.chosen();
    if (!m?.player1 || !m.player2 || !game || this.tie()) return;
    const winner = this.s1() > this.s2() ? m.player1.id : m.player2.id;
    this.send({ winner_id: winner, minigame: game, score1: this.s1(), score2: this.s2() });
  }

  protected registerManual(winnerId: number): void {
    this.send({ winner_id: winnerId });
  }

  private send(body: { winner_id: number; minigame?: string; score1?: number; score2?: number }): void {
    const m = this.match();
    if (!m) return;
    this.busy.set(true);
    this.api.registerResult(Number(this.id()), m.id, body).subscribe({
      next: (d) => {
        this.toast.ok(d.status === 'finalizado' ? `¡Torneo finalizado! Campeón: ${d.champion?.nick}` : 'Resultado registrado');
        this.router.navigate(['/torneos', d.id]);
      },
      error: (e) => {
        this.toast.error(errorMessage(e));
        this.busy.set(false);
      },
    });
  }
}
