import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, effect, inject, input, output, signal } from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

type Phase = 'watch' | 'repeat';

/** Campanillas del jardín: repite la secuencia que se ilumina. Un fallo termina la partida. */
@Component({
  selector: 'app-game-campanillas-jardin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">
        @if (phase() === 'watch') { 👀 Mira la secuencia… } @else { 👆 Ronda {{ round() }}: repítela }
      </p>
      <div class="bells">
        @for (b of bells; track b.id) {
          <button type="button" class="bell" [style.--c]="b.color" [class.lit]="lit() === b.id"
            [disabled]="phase() !== 'repeat'" [attr.aria-label]="'Campanilla ' + b.name" (pointerdown)="press($event, b.id)">
            🔔
          </button>
        }
      </div>
      <p class="prog">{{ typed() }} / {{ seq.length }}</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .hint { margin: 0; font-weight: 700; color: var(--ink-soft, #7a6558); }
    .bells { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; width: 100%; max-width: 340px; }
    .bell { aspect-ratio: 1; border-radius: 26px; border: 3px solid color-mix(in srgb, var(--c) 70%, #fff); background: color-mix(in srgb, var(--c) 35%, #fff);
      font-size: clamp(2.4rem, 14vw, 3.6rem); cursor: pointer; transition: transform .1s, filter .1s; touch-action: manipulation; user-select: none; }
    .bell:disabled { cursor: default; }
    .bell.lit { background: var(--c); transform: scale(1.06); filter: brightness(1.1); box-shadow: 0 0 22px var(--c); }
    .prog { margin: 0; color: var(--ink-soft, #7a6558); font-variant-numeric: tabular-nums; }
  `,
})
export class CampanillasJardin implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly bells = [
    { id: 0, name: 'rosa', color: '#f4a6b7' },
    { id: 1, name: 'dorada', color: '#f2cc8f' },
    { id: 2, name: 'verde', color: '#81b29a' },
    { id: 3, name: 'azul', color: '#8fb8de' },
  ];
  protected readonly phase = signal<Phase>('watch');
  protected readonly lit = signal<number | null>(null);
  protected readonly round = signal(1);
  protected readonly typed = signal(0);
  protected readonly points = signal(0);
  protected seq: number[] = [];

  private rnd = seededRandom(1);
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private destroyed = false;
  private last = -1;

  constructor() {
    effect(() => {
      const n = this.points();
      if (n !== this.last) {
        this.last = n;
        this.score.emit(n);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.timers.forEach((t) => clearTimeout(t));
    });
  }

  ngOnInit(): void {
    this.rnd = seededRandom(this.seed());
    this.nextRound();
  }

  protected press(ev: PointerEvent, id: number): void {
    ev.preventDefault();
    if (this.phase() !== 'repeat') return;
    this.flash(id, 220);
    if (id !== this.seq[this.typed()]) {
      this.audio.sfx('bad');
      this.later(() => this.complete.emit(), 500);
      return;
    }
    this.audio.sfx('ok');
    const n = this.typed() + 1;
    this.typed.set(n);
    this.points.update((v) => v + 5);
    if (n === this.seq.length) {
      this.points.update((v) => v + 10);
      this.round.update((r) => r + 1);
      this.phase.set('watch');
      this.later(() => this.nextRound(), 700);
    }
  }

  private nextRound(): void {
    this.seq = [...this.seq, Math.floor(this.rnd() * 4)];
    this.typed.set(0);
    this.phase.set('watch');
    const step = Math.max(320, 560 - this.round() * 20);
    this.seq.forEach((id, i) => this.later(() => this.flash(id, step * 0.7), 500 + i * step));
    this.later(() => this.phase.set('repeat'), 500 + this.seq.length * step);
  }

  private flash(id: number, ms: number): void {
    this.lit.set(id);
    this.later(() => this.lit.set(null), ms);
  }

  private later(fn: () => void, ms: number): void {
    if (this.destroyed) return;
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }
}
