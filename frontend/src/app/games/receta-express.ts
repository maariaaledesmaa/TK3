import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

interface Ingredient {
  e: string;
  name: string;
  color: string;
}

const POOL: Ingredient[] = [
  { e: '🍅', name: 'tomate', color: 'rojo' },
  { e: '🍓', name: 'fresa', color: 'rojo' },
  { e: '🌶️', name: 'chile', color: 'rojo' },
  { e: '🥕', name: 'zanahoria', color: 'naranja' },
  { e: '🍊', name: 'naranja', color: 'naranja' },
  { e: '🎃', name: 'calabaza', color: 'naranja' },
  { e: '🧅', name: 'cebolla', color: 'blanco' },
  { e: '🥚', name: 'huevo', color: 'blanco' },
  { e: '🧄', name: 'ajo', color: 'blanco' },
  { e: '🥦', name: 'brócoli', color: 'verde' },
  { e: '🫑', name: 'pimiento', color: 'verde' },
  { e: '🥬', name: 'lechuga', color: 'verde' },
  { e: '🥒', name: 'pepino', color: 'verde' },
  { e: '🍄', name: 'champiñón', color: 'marrón' },
  { e: '🥔', name: 'patata', color: 'marrón' },
  { e: '🌰', name: 'castaña', color: 'marrón' },
  { e: '🧀', name: 'queso', color: 'amarillo' },
  { e: '🌽', name: 'maíz', color: 'amarillo' },
  { e: '🍋', name: 'limón', color: 'amarillo' },
  { e: '🍌', name: 'plátano', color: 'amarillo' },
  { e: '🍆', name: 'berenjena', color: 'morado' },
  { e: '🫐', name: 'arándanos', color: 'morado' },
];

const COLOR_PLURAL: Record<string, string> = {
  rojo: 'rojos',
  naranja: 'naranjas',
  blanco: 'blancos',
  verde: 'verdes',
  marrón: 'marrones',
  amarillo: 'amarillos',
};
const COLOR_HEX: Record<string, string> = {
  rojo: '#d9534f',
  naranja: '#f0923c',
  blanco: '#f4efe6',
  verde: '#6ba368',
  marrón: '#9a6b45',
  amarillo: '#e8c43c',
};
const TARGET_COLORS = Object.keys(COLOR_PLURAL);

interface Round {
  kind: 'order' | 'color';
  board: Ingredient[];
  /** order: índices del tablero en orden de toque. color: índices de los ingredientes del color. */
  targets: number[];
  color: string;
}

@Component({
  selector: 'app-game-receta-express',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <div class="note" aria-live="polite">
        <div class="title">📒 Libreta de cocina <span class="n">Receta {{ roundNo() }}</span></div>
        @if (round().kind === 'order') {
          <p class="rule">Toca en este orden:</p>
          <div class="seq">
            @for (i of round().targets; track $index) {
              <span class="step" [class.done]="$index < step()" [class.cur]="$index === step()">{{ round().board[i].e }}</span>
              @if (!$last) {
                <span class="arrow" aria-hidden="true">→</span>
              }
            }
          </div>
        } @else {
          <p class="rule">
            Toca solo los ingredientes
            <strong><span class="sw" [style.background]="hex()"></span>{{ plural() }}</strong>
            <span class="count">({{ found().size }}/{{ round().targets.length }})</span>
          </p>
        }
      </div>
      <div class="board">
        @for (ing of round().board; track $index) {
          <button
            type="button"
            class="ing"
            [class.shake]="shake() === $index"
            [class.ok]="isDone($index)"
            [attr.aria-label]="ing.name + ' (' + ing.color + ')'"
            (click)="tap($index)"
          >
            <span class="em">{{ ing.e }}</span>
            <span class="nm">{{ ing.color }}</span>
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; gap: 12px; align-items: center; }
    .note {
      width: 100%; max-width: 440px; padding: 10px 14px; border-radius: 14px; text-align: center;
      background: repeating-linear-gradient(#fffdf6, #fffdf6 25px, #e9dfc9 26px);
      border: 2px solid #e2cfa8; border-left: 10px solid var(--primary, #e07a5f);
    }
    .title { font-weight: 700; color: var(--ink-soft, #7a6558); font-size: .85rem; display: flex; justify-content: space-between; }
    .n { font-weight: 600; }
    .rule { margin: 6px 0; font-size: 1.05rem; color: var(--ink, #4a3a32); }
    .sw { display: inline-block; width: 14px; height: 14px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px #b8a58c; margin-right: 5px; vertical-align: -1px; }
    .count { color: var(--ink-soft, #7a6558); font-size: .9rem; }
    .seq { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px; }
    .step { font-size: 2rem; padding: 2px 6px; border-radius: 12px; }
    .step.cur { background: var(--honey, #f2cc8f); box-shadow: 0 0 0 2px var(--primary, #e07a5f); }
    .step.done { opacity: .3; text-decoration: line-through; }
    .arrow { color: var(--ink-soft, #7a6558); }
    .board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; width: 100%; max-width: 380px; }
    .ing {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
      aspect-ratio: 1; border-radius: 18px; cursor: pointer; font: inherit; touch-action: manipulation;
      background: var(--card, #fffaf2); border: 2px solid var(--line, #ecdcc8); transition: transform .1s, background .15s;
    }
    .ing:active { transform: scale(.94); }
    .ing:focus-visible { outline: 3px solid var(--primary, #e07a5f); outline-offset: 2px; }
    .ing.ok { background: #dff0e5; border-color: var(--sage, #81b29a); }
    .em { font-size: clamp(2rem, 11vw, 3rem); line-height: 1; }
    .nm { font-size: .7rem; color: var(--ink-soft, #7a6558); }
    .shake { animation: shake .3s; border-color: #d9534f; background: #fbe3e1; }
    @keyframes shake { 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }
    @media (prefers-reduced-motion: reduce) { .shake { animation: none; } }
  `,
})
export class RecetaExpress implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);

  private rnd: (() => number) | null = null;
  private roundIndex = 0;
  private startKind = 0;
  private shakeTimer: ReturnType<typeof setTimeout> | null = null;
  private last = -1;

  protected readonly points = signal(0);
  protected readonly round = signal<Round>({ kind: 'order', board: [], targets: [], color: '' });
  protected readonly roundNo = signal(1);
  protected readonly step = signal(0);
  protected readonly found = signal<ReadonlySet<number>>(new Set());
  protected readonly shake = signal<number | null>(null);
  protected readonly hex = computed(() => COLOR_HEX[this.round().color] ?? '#ccc');
  protected readonly plural = computed(() => COLOR_PLURAL[this.round().color] ?? '');

  constructor() {
    effect(() => this.emitScore(this.points()));
    inject(DestroyRef).onDestroy(() => {
      if (this.shakeTimer !== null) clearTimeout(this.shakeTimer);
    });
  }

  ngOnInit(): void {
    this.rnd = seededRandom(this.seed());
    this.startKind = this.rnd() < 0.5 ? 0 : 1;
    this.newRound();
  }

  protected isDone(i: number): boolean {
    const r = this.round();
    if (r.kind === 'order') return r.targets.slice(0, this.step()).includes(i);
    return this.found().has(i);
  }

  protected tap(i: number): void {
    const r = this.round();
    if (r.targets.length === 0) return;
    let correct: boolean;
    if (r.kind === 'order') {
      correct = r.targets[this.step()] === i;
    } else {
      if (this.found().has(i)) return;
      correct = r.targets.includes(i);
    }
    if (!correct) {
      this.audio.sfx('bad');
      this.points.update((p) => Math.max(0, p - 5));
      this.doShake(i);
      return;
    }
    this.audio.sfx('ok');
    this.points.update((p) => p + 5);
    let completed: boolean;
    if (r.kind === 'order') {
      this.step.update((s) => s + 1);
      completed = this.step() >= r.targets.length;
    } else {
      this.found.update((f) => new Set(f).add(i));
      completed = this.found().size >= r.targets.length;
    }
    if (completed) {
      this.points.update((p) => p + 10);
      this.audio.sfx('win');
      this.roundIndex++;
      this.newRound();
    }
  }

  private doShake(i: number): void {
    this.shake.set(null);
    if (this.shakeTimer !== null) clearTimeout(this.shakeTimer);
    // Reinicia la animación en el siguiente ciclo.
    this.shakeTimer = setTimeout(() => {
      this.shake.set(i);
      this.shakeTimer = setTimeout(() => {
        this.shake.set(null);
        this.shakeTimer = null;
      }, 320);
    }, 0);
  }

  private shuffle<T>(arr: T[]): T[] {
    const rnd = this.rnd ?? Math.random;
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  private newRound(): void {
    const rnd = this.rnd ?? Math.random;
    const kind = (this.startKind + this.roundIndex) % 2 === 0 ? 'order' : 'color';
    let round: Round;
    if (kind === 'order') {
      const board = this.shuffle(POOL).slice(0, 9);
      const length = Math.min(5, 3 + Math.floor(this.roundIndex / 2));
      const targets = this.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, length);
      round = { kind, board, targets, color: '' };
    } else {
      const color = TARGET_COLORS[Math.floor(rnd() * TARGET_COLORS.length)];
      const matching = this.shuffle(POOL.filter((x) => x.color === color));
      const k = Math.min(matching.length, 3 + Math.floor(rnd() * 2));
      const chosen = matching.slice(0, k);
      const others = this.shuffle(POOL.filter((x) => x.color !== color)).slice(0, 9 - k);
      const board = this.shuffle([...chosen, ...others]);
      const targets = board.map((x, i) => (x.color === color ? i : -1)).filter((i) => i >= 0);
      round = { kind, board, targets, color };
    }
    this.step.set(0);
    this.found.set(new Set());
    this.round.set(round);
    this.roundNo.set(this.roundIndex + 1);
  }

  private emitScore(n: number): void {
    if (n !== this.last) {
      this.last = n;
      this.score.emit(n);
    }
  }
}
