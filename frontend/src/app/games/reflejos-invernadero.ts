import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

type Kind = 'good' | 'bad';
interface SpawnEvent {
  pot: number;
  kind: Kind;
}
interface Active {
  kind: Kind;
  id: number;
}

@Component({
  selector: 'app-game-reflejos-invernadero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">Toca los brotes 🌱 · evita los bichitos 🐛</p>
      <div class="grid">
        @for (p of pots; track p) {
          <button
            type="button"
            class="pot"
            [class.good]="actives().get(p)?.kind === 'good'"
            [class.bad]="actives().get(p)?.kind === 'bad'"
            [class.fx-ok]="fx()?.pot === p && fx()?.good"
            [class.fx-bad]="fx()?.pot === p && !fx()?.good"
            [attr.aria-label]="label(p)"
            (pointerdown)="hit($event, p)"
            (keydown.enter)="hit(null, p)"
            (keydown.space)="hit(null, p)"
          >
            <span class="plant" aria-hidden="true">
              @switch (actives().get(p)?.kind) {
                @case ('good') { 🌱 }
                @case ('bad') { 🐛 }
              }
            </span>
            <span class="pt" aria-hidden="true">🪴</span>
            @if (fx()?.pot === p) {
              <span class="pop" aria-hidden="true">{{ fx()?.good ? '+10' : '-10' }}</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .hint { margin: 0; color: var(--ink-soft, #7a6558); text-align: center; }
    .grid {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; max-width: 380px; padding: 12px;
      border-radius: 22px; background: linear-gradient(#e6f3e0, #cfe6c9); border: 2px solid #b5d3ad;
    }
    .pot {
      position: relative; aspect-ratio: 1; border-radius: 18px; cursor: pointer; border: 2px solid #d6c3a3; overflow: hidden;
      background: #f6ead2; touch-action: manipulation; user-select: none; -webkit-user-select: none; font: inherit; padding: 0;
    }
    .pot:focus-visible { outline: 3px solid var(--primary, #e07a5f); outline-offset: 2px; }
    .pt { position: absolute; left: 0; right: 0; bottom: 4%; font-size: clamp(2.2rem, 12vw, 3.4rem); line-height: 1; z-index: 1; }
    .plant {
      position: absolute; left: 0; right: 0; top: 6%; font-size: clamp(1.8rem, 10vw, 2.8rem); line-height: 1; z-index: 2;
      animation: rise .18s ease-out;
    }
    .pot.good { background: #e4f4dc; border-color: var(--sage, #81b29a); }
    .pot.bad { background: #f7e3d6; border-color: #d98a63; }
    .fx-ok { background: #cdeec3; }
    .fx-bad { background: #f6cfc9; }
    .pop { position: absolute; top: 4px; right: 8px; z-index: 3; font-weight: 800; animation: float .6s ease-out forwards; }
    .fx-ok .pop { color: #3f8a4f; }
    .fx-bad .pop { color: #c0392b; }
    @keyframes rise { from { transform: translateY(40%); opacity: 0; } }
    @keyframes float { to { transform: translateY(-14px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .plant, .pop { animation: none; } }
  `,
})
export class ReflejosInvernadero implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly pots = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly points = signal(0);
  protected readonly actives = signal<ReadonlyMap<number, Active>>(new Map());
  protected readonly fx = signal<{ pot: number; good: boolean } | null>(null);

  private events: SpawnEvent[] = [];
  private cursor = 0;
  private nextId = 1;
  private destroyed = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private fxTimer: ReturnType<typeof setTimeout> | null = null;
  private last = -1;

  constructor() {
    effect(() => this.emitScore(this.points()));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.timers.forEach((t) => clearTimeout(t));
      this.timers.clear();
      if (this.fxTimer !== null) clearTimeout(this.fxTimer);
    });
  }

  ngOnInit(): void {
    const rnd = seededRandom(this.seed());
    let prev = -1;
    for (let i = 0; i < 400; i++) {
      let pot = Math.floor(rnd() * 9);
      if (pot === prev) pot = (pot + 1 + Math.floor(rnd() * 8)) % 9;
      prev = pot;
      this.events.push({ pot, kind: rnd() < 0.7 ? 'good' : 'bad' });
    }
    this.later(() => this.spawn(), 600);
  }

  protected label(p: number): string {
    const a = this.actives().get(p);
    const base = 'Maceta ' + (p + 1);
    if (a?.kind === 'good') return base + ': brote';
    if (a?.kind === 'bad') return base + ': bichito';
    return base + ': vacía';
  }

  protected hit(ev: PointerEvent | null, p: number): void {
    ev?.preventDefault();
    const a = this.actives().get(p);
    if (!a) return;
    this.remove(p, a.id);
    const good = a.kind === 'good';
    if (good) {
      this.points.update((v) => v + 10);
      this.audio.sfx('ok');
    } else {
      this.points.update((v) => Math.max(0, v - 10));
      this.audio.sfx('bad');
    }
    this.fx.set({ pot: p, good });
    if (this.fxTimer !== null) clearTimeout(this.fxTimer);
    this.fxTimer = setTimeout(() => {
      this.fxTimer = null;
      this.fx.set(null);
    }, 600);
  }

  private spawn(): void {
    if (this.destroyed || this.timeLeft() <= 0) return;
    const f = Math.min(1, Math.max(0, 1 - this.timeLeft() / this.duration()));
    const interval = 900 - 450 * f;
    const visible = 900 - 300 * f;
    const ev = this.events[this.cursor++ % this.events.length];
    const id = this.nextId++;
    this.actives.update((m) => new Map(m).set(ev.pot, { kind: ev.kind, id }));
    this.later(() => this.remove(ev.pot, id), visible);
    this.later(() => this.spawn(), interval);
  }

  private remove(pot: number, id: number): void {
    const a = this.actives().get(pot);
    if (!a || a.id !== id) return;
    this.actives.update((m) => {
      const n = new Map(m);
      n.delete(pot);
      return n;
    });
  }

  private later(fn: () => void, ms: number): void {
    if (this.destroyed) return;
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private emitScore(n: number): void {
    if (n !== this.last) {
      this.last = n;
      this.score.emit(n);
    }
  }
}
