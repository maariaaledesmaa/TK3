import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, effect, inject, input, output, signal } from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

interface Card {
  id: number;
  face: string;
  up: boolean;
  done: boolean;
}

/** Pares de tazas: encuentra las 6 parejas. Completarlo antes de tiempo da bonus. */
@Component({
  selector: 'app-game-pares-tazas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">Parejas: {{ pairs() }} / 6</p>
      <div class="grid">
        @for (c of cards(); track c.id) {
          <button type="button" class="card-t" [class.up]="c.up || c.done" [class.done]="c.done"
            [attr.aria-label]="c.up || c.done ? c.face : 'Carta boca abajo'" (pointerdown)="flip($event, c.id)">
            <span>{{ c.up || c.done ? c.face : '🍃' }}</span>
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .hint { margin: 0; font-weight: 700; color: var(--ink-soft, #7a6558); }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; width: 100%; max-width: 400px; }
    .card-t { aspect-ratio: 1; border-radius: 16px; border: 2px solid var(--line, #f0dfcc); background: #f6ead2; font-size: clamp(1.6rem, 9vw, 2.4rem);
      cursor: pointer; transition: transform .15s; touch-action: manipulation; user-select: none; padding: 0; }
    .card-t.up { background: #fff; border-color: var(--honey, #f2cc8f); transform: rotateY(0); }
    .card-t.done { background: #e5f2ea; border-color: var(--sage, #81b29a); opacity: .85; }
  `,
})
export class ParesTazas implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly cards = signal<Card[]>([]);
  protected readonly pairs = signal(0);
  protected readonly points = signal(0);

  private open: number[] = [];
  private locked = false;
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
    const rnd = seededRandom(this.seed());
    const faces = ['☕', '🫖', '🍵', '🧁', '🍪', '🍯'];
    const deck = [...faces, ...faces];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.cards.set(deck.map((face, id) => ({ id, face, up: false, done: false })));
  }

  protected flip(ev: PointerEvent, id: number): void {
    ev.preventDefault();
    const card = this.cards()[id];
    if (this.locked || card.up || card.done || this.timeLeft() <= 0) return;
    this.patch([id], { up: true });
    this.open.push(id);
    if (this.open.length < 2) return;

    const [a, b] = this.open;
    this.open = [];
    if (this.cards()[a].face === this.cards()[b].face) {
      this.patch([a, b], { done: true, up: false });
      this.audio.sfx('ok');
      this.pairs.update((p) => p + 1);
      this.points.update((v) => v + 10);
      if (this.pairs() === 6) {
        this.points.update((v) => v + Math.floor(this.timeLeft()));
        this.later(() => this.complete.emit(), 400);
      }
    } else {
      this.locked = true;
      this.audio.sfx('bad');
      this.points.update((v) => Math.max(0, v - 2));
      this.later(() => {
        this.patch([a, b], { up: false });
        this.locked = false;
      }, 650);
    }
  }

  private patch(ids: number[], change: Partial<Card>): void {
    this.cards.update((list) => list.map((c) => (ids.includes(c.id) ? { ...c, ...change } : c)));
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
