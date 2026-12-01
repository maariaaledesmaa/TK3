import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from './audio.service';
import { GameKey, gameInfo } from './game-catalog';
import { BandejaMerienda } from './bandeja-merienda';
import { CerrojoDiario } from './cerrojo-diario';
import { OvilloEnredado } from './ovillo-enredado';
import { RecetaExpress } from './receta-express';
import { ReflejosInvernadero } from './reflejos-invernadero';
import { CampanillasJardin } from './campanillas-jardin';
import { ParesTazas } from './pares-tazas';
import { CuentasPanaderia } from './cuentas-panaderia';

type Phase = 'intro' | 'playing' | 'done';

@Component({
  selector: 'app-game-shell',
  imports: [BandejaMerienda, CerrojoDiario, OvilloEnredado, RecetaExpress, ReflejosInvernadero, CampanillasJardin, ParesTazas, CuentasPanaderia],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="shell">
      @switch (phase()) {
        @case ('intro') {
          <div class="intro card">
            <img class="cover" [src]="info().cover" [alt]="'Portada de ' + info().name" />
            <h2>{{ info().emoji }} {{ info().name }}</h2>
            <p class="skill"><span class="chip">{{ info().skill }}</span></p>
            <p class="tagline">{{ info().tagline }}</p>
            <ul class="rules">
              @for (r of info().rules; track r) {
                <li>{{ r }}</li>
              }
            </ul>
            <p class="dur">Duración: {{ info().duration }} s</p>
            <button type="button" class="btn primary big" (click)="begin()">¡Empezar!</button>
          </div>
        }
        @case ('playing') {
          <div class="play">
            <header class="bar card">
              <div class="who">
                <strong>{{ info().emoji }} {{ info().name }}</strong>
                @if (playerLabel()) {
                  <span class="player">{{ playerLabel() }}</span>
                }
              </div>
              <div class="score" aria-live="polite">
                <span class="lbl">Puntos</span>
                <span class="val">{{ score() }}</span>
              </div>
              <button
                type="button"
                class="btn ghost mute"
                (click)="audio.toggleMute()"
                [attr.aria-label]="audio.muted() ? 'Activar sonido' : 'Silenciar sonido'"
              >
                {{ audio.muted() ? '🔇' : '🔊' }}
              </button>
            </header>
            <div class="timer" [class.tense]="tense()">
              <div
                class="track"
                role="progressbar"
                aria-label="Tiempo restante"
                aria-valuemin="0"
                [attr.aria-valuemax]="info().duration"
                [attr.aria-valuenow]="secondsLeft()"
              >
                <div class="fill" [style.width.%]="progress()"></div>
              </div>
              <span class="secs">{{ secondsLeft() }} s</span>
            </div>
            <div class="stage card">
              @switch (game()) {
                @case ('bandeja-merienda') {
                  <app-game-bandeja-merienda
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('cerrojo-diario') {
                  <app-game-cerrojo-diario
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('ovillo-enredado') {
                  <app-game-ovillo-enredado
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('receta-express') {
                  <app-game-receta-express
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('reflejos-invernadero') {
                  <app-game-reflejos-invernadero
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('campanillas-jardin') {
                  <app-game-campanillas-jardin
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('pares-tazas') {
                  <app-game-pares-tazas
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
                @case ('cuentas-panaderia') {
                  <app-game-cuentas-panaderia
                    [seed]="seed()"
                    [timeLeft]="timeLeft()"
                    [duration]="info().duration"
                    (score)="score.set($event)"
                    (complete)="finish()"
                  />
                }
              }
            </div>
          </div>
        }
        @case ('done') {
          <div class="done card">
            <div class="emoji">{{ timedOut() ? '⏰' : '🎉' }}</div>
            <h2>{{ timedOut() ? '¡Tiempo!' : '¡Completado!' }}</h2>
            @if (playerLabel()) {
              <p class="player">{{ playerLabel() }}</p>
            }
            <div class="final">{{ score() }}</div>
            <p class="lbl">puntos</p>
            <button type="button" class="btn primary big" (click)="finished.emit(score())">
              Continuar
            </button>
          </div>
        }
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .shell { max-width: 640px; margin: 0 auto; padding: 0 4px; color: var(--ink, #4a3a32); }
    .card {
      background: var(--card, #fffaf2);
      border: 1px solid var(--line, #ecdcc8);
      border-radius: var(--radius, 18px);
      box-shadow: var(--shadow, 0 6px 18px rgba(120, 80, 50, 0.12));
    }
    .btn {
      font: inherit; cursor: pointer; border-radius: 999px; padding: 10px 18px;
      border: 1px solid var(--line, #ecdcc8); background: var(--card, #fffaf2); color: var(--ink, #4a3a32);
    }
    .btn.primary { background: var(--primary, #e07a5f); border-color: var(--primary-dark, #c8614a); color: #fff; font-weight: 700; }
    .btn.ghost { background: transparent; }
    .big { font-size: 1.2rem; padding: 14px 32px; min-height: 52px; }
    .intro, .done { padding: 16px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .cover { width: 100%; max-width: 480px; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 14px; }
    h2 { margin: 4px 0 0; font-size: 1.5rem; }
    .skill, .tagline, .dur { margin: 0; }
    .chip {
      display: inline-block; padding: 3px 12px; border-radius: 999px;
      background: var(--honey, #f2cc8f); color: var(--ink, #4a3a32); font-size: 0.85rem; font-weight: 600;
    }
    .tagline { color: var(--ink-soft, #7a6558); font-style: italic; }
    .rules { text-align: left; margin: 4px 0; padding-left: 22px; color: var(--ink-soft, #7a6558); line-height: 1.4; }
    .dur { font-size: 0.85rem; color: var(--ink-soft, #7a6558); }
    .play { display: flex; flex-direction: column; gap: 10px; }
    .bar { display: flex; align-items: center; gap: 10px; padding: 8px 12px; }
    .who { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .who strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .player { font-size: 0.85rem; color: var(--ink-soft, #7a6558); }
    .score { display: flex; flex-direction: column; align-items: center; min-width: 56px; }
    .lbl { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-soft, #7a6558); }
    .val { font-size: 1.6rem; font-weight: 800; line-height: 1; }
    .mute { min-width: 48px; min-height: 44px; padding: 6px 10px; font-size: 1.2rem; }
    .timer { display: flex; align-items: center; gap: 10px; }
    .track { flex: 1; height: 12px; border-radius: 999px; background: var(--line, #ecdcc8); overflow: hidden; }
    .fill { height: 100%; border-radius: 999px; background: var(--sage, #81b29a); transition: width 0.1s linear, background 0.3s; }
    .timer.tense .fill { background: var(--primary, #e07a5f); animation: pulse 0.9s ease-in-out infinite; }
    .timer.tense .secs { color: var(--primary-dark, #c8614a); }
    .secs { min-width: 44px; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    @keyframes pulse { 50% { opacity: 0.6; } }
    .stage { padding: 12px; min-height: 280px; }
    .done .emoji { font-size: 3rem; }
    .final { font-size: 4rem; font-weight: 800; color: var(--primary-dark, #c8614a); line-height: 1; }
    .done .lbl { margin: 0 0 8px; }
    @media (prefers-reduced-motion: reduce) { .timer.tense .fill { animation: none; } }
  `,
})
export class GameShell {
  readonly game = input.required<GameKey>();
  readonly seed = input<number>(1);
  readonly playerLabel = input<string>('');
  readonly finished = output<number>();

  protected readonly audio = inject(AudioService);
  protected readonly info = computed(() => gameInfo(this.game()));
  protected readonly phase = signal<Phase>('intro');
  protected readonly score = signal(0);
  protected readonly timeLeft = signal(0);
  protected readonly timedOut = signal(false);
  protected readonly secondsLeft = computed(() => Math.ceil(this.timeLeft()));
  protected readonly progress = computed(() => {
    const d = this.info().duration;
    return d > 0 ? Math.max(0, Math.min(100, (this.timeLeft() / d) * 100)) : 0;
  });
  protected readonly tense = computed(
    () => this.timeLeft() <= Math.max(6, this.info().duration * 0.25),
  );

  private timer: ReturnType<typeof setInterval> | null = null;
  private endAt = 0;
  private tensionOn = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.clearTimer();
      this.audio.stop();
    });
  }

  protected begin(): void {
    if (this.phase() !== 'intro') return;
    this.audio.start();
    this.score.set(0);
    this.timedOut.set(false);
    this.tensionOn = false;
    const duration = this.info().duration;
    this.timeLeft.set(duration);
    this.endAt = Date.now() + duration * 1000;
    this.phase.set('playing');
    this.timer = setInterval(() => this.tick(), 100);
  }

  private tick(): void {
    const left = Math.max(0, (this.endAt - Date.now()) / 1000);
    this.timeLeft.set(left);
    const tense = left <= Math.max(6, this.info().duration * 0.25);
    if (tense !== this.tensionOn) {
      this.tensionOn = tense;
      this.audio.setTension(tense);
    }
    if (left <= 0) {
      this.timedOut.set(true);
      this.finish();
    }
  }

  protected finish(): void {
    if (this.phase() !== 'playing') return;
    this.clearTimer();
    this.audio.stop();
    this.audio.sfx('win');
    this.phase.set('done');
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
