import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

const ITEMS = ['🧁', '🍰', '🍪', '🍩', '☕', '🫖', '🍓', '🥐', '🍯', '🧇', '🍮', '🥧'];
const MEMO_SECONDS = 6;

@Component({
  selector: 'app-game-bandeja-merienda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (memorizing()) {
      <div class="wrap">
        <p class="hint">Memoriza… <strong>{{ memoLeft() }}</strong></p>
        <div class="tray" aria-label="Bandeja con seis dulces">
          @for (it of shown(); track it) {
            <span class="item">{{ it }}</span>
          }
        </div>
      </div>
    } @else {
      <div class="wrap">
        <p class="hint">¿Qué había en la bandeja? Marca los {{ shown().length }} que viste.</p>
        <div class="grid">
          @for (it of items; track it) {
            <button
              type="button"
              class="cell"
              [class.on]="selected().has(it)"
              [attr.aria-pressed]="selected().has(it)"
              [attr.aria-label]="'Dulce ' + it"
              [disabled]="done()"
              (click)="toggle(it)"
            >
              {{ it }}
            </button>
          }
        </div>
        <button type="button" class="ready" [disabled]="done()" (click)="ready()">¡Listo!</button>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .hint { margin: 0; text-align: center; color: var(--ink-soft, #7a6558); font-size: 1.05rem; }
    .hint strong { font-size: 1.6rem; color: var(--primary-dark, #c8614a); }
    .tray {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; max-width: 380px;
      padding: 16px; border-radius: 24px;
      background: linear-gradient(#f3d9b1, #e8c493); border: 3px solid #d2a56b;
      box-shadow: inset 0 2px 6px rgba(255,255,255,.5), 0 6px 14px rgba(120,80,50,.2);
    }
    .item { font-size: clamp(2.2rem, 12vw, 3.4rem); text-align: center; animation: pop .5s ease backwards; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 100%; max-width: 420px; }
    .cell {
      font-size: clamp(1.8rem, 9vw, 2.6rem); aspect-ratio: 1; border-radius: 16px; cursor: pointer;
      background: var(--card, #fffaf2); border: 2px solid var(--line, #ecdcc8); touch-action: manipulation;
      transition: transform .12s, background .12s, border-color .12s;
    }
    .cell.on { background: var(--honey, #f2cc8f); border-color: var(--primary, #e07a5f); transform: scale(1.05); }
    .cell:focus-visible, .ready:focus-visible { outline: 3px solid var(--primary, #e07a5f); outline-offset: 2px; }
    .ready {
      font: inherit; font-weight: 700; font-size: 1.15rem; padding: 12px 32px; min-height: 48px; border-radius: 999px; cursor: pointer;
      background: var(--sage, #81b29a); color: #fff; border: 0;
    }
    button[disabled] { opacity: .6; cursor: default; }
    @keyframes pop { from { transform: scale(.3); opacity: 0; } }
  `,
})
export class BandejaMerienda {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly items = ITEMS;
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly done = signal(false);
  private readonly bonus = signal(0);
  private last = -1;

  protected readonly shown = computed(() => {
    const rnd = seededRandom(this.seed());
    const pool = [...ITEMS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 6);
  });

  protected readonly memorizing = computed(
    () => this.timeLeft() > this.duration() - MEMO_SECONDS,
  );
  protected readonly memoLeft = computed(() =>
    Math.max(1, Math.ceil(this.timeLeft() - (this.duration() - MEMO_SECONDS))),
  );

  private readonly points = computed(() => {
    const shown = this.shown();
    let correct = 0;
    let wrong = 0;
    for (const s of this.selected()) {
      if (shown.includes(s)) correct++;
      else wrong++;
    }
    return Math.max(0, correct * 12 - wrong * 8) + this.bonus();
  });

  constructor() {
    effect(() => this.emitScore(this.points()));
  }

  protected toggle(it: string): void {
    if (this.done()) return;
    const next = new Set(this.selected());
    if (next.has(it)) {
      next.delete(it);
    } else {
      next.add(it);
      this.audio.sfx(this.shown().includes(it) ? 'ok' : 'bad');
    }
    this.selected.set(next);
  }

  protected ready(): void {
    if (this.done()) return;
    this.done.set(true);
    this.bonus.set(Math.max(0, Math.floor(this.timeLeft())));
    this.emitScore(this.points());
    this.complete.emit();
  }

  private emitScore(n: number): void {
    if (n !== this.last) {
      this.last = n;
      this.score.emit(n);
    }
  }
}
