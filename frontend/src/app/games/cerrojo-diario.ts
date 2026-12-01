import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

const ATTEMPTS = 5;
const CX = 120;
const CY = 120;
const R = 90;

function polar(angleDeg: number, r: number): { x: number; y: number } {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

function arcPath(center: number, half: number, r: number): string {
  const s = polar(center - half, r);
  const e = polar(center + half, r);
  const large = half * 2 > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

@Component({
  selector: 'app-game-cerrojo-diario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">
        Intento <strong>{{ attemptShown() }}</strong> de {{ attempts }}
        <span class="dots" aria-hidden="true">
          @for (r of results(); track $index) {
            <i [class.hit]="r > 0">{{ r }}</i>
          }
        </span>
      </p>
      <svg viewBox="0 0 240 240" class="dial" role="img" aria-label="Dial del cerrojo con zona dorada">
        <circle [attr.cx]="120" [attr.cy]="120" r="108" class="plate" />
        <circle [attr.cx]="120" [attr.cy]="120" r="90" class="ring" />
        <path [attr.d]="arc()" class="arc" />
        @for (t of ticks; track t) {
          <line [attr.x1]="tick(t, 98).x" [attr.y1]="tick(t, 98).y" [attr.x2]="tick(t, 106).x" [attr.y2]="tick(t, 106).y" class="tick" />
        }
        <g [attr.transform]="'rotate(' + angle() + ' 120 120)'">
          <line x1="120" y1="120" x2="120" y2="26" class="needle" />
          <circle cx="120" cy="24" r="8" class="knob" />
        </g>
        <circle cx="120" cy="120" r="10" class="hub" />
        <text x="120" y="162" text-anchor="middle" class="msg" [class.show]="feedback() !== ''">{{ feedback() }}</text>
      </svg>
      <button type="button" class="go" [disabled]="locked()" (click)="stop()" aria-label="Detener el marcador">
        ¡Ahora!
      </button>
      <p class="sub">También puedes usar la barra espaciadora.</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .hint { margin: 0; color: var(--ink-soft, #7a6558); display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: center; }
    .dots { display: inline-flex; gap: 4px; }
    .dots i {
      font-style: normal; font-size: .75rem; min-width: 26px; text-align: center; padding: 2px 6px; border-radius: 999px;
      background: var(--line, #ecdcc8); color: var(--ink-soft, #7a6558);
    }
    .dots i.hit { background: var(--honey, #f2cc8f); color: var(--ink, #4a3a32); font-weight: 700; }
    .dial { width: min(100%, 320px); height: auto; touch-action: manipulation; }
    .plate { fill: #f6e6cc; stroke: #d2a56b; stroke-width: 4; }
    .ring { fill: #fffaf2; stroke: #e6cfa8; stroke-width: 14; }
    .arc { fill: none; stroke: #e3b23c; stroke-width: 14; stroke-linecap: round; filter: drop-shadow(0 0 4px rgba(227,178,60,.8)); }
    .tick { stroke: #b88a55; stroke-width: 2; stroke-linecap: round; }
    .needle { stroke: var(--primary-dark, #c8614a); stroke-width: 4; stroke-linecap: round; }
    .knob { fill: var(--primary, #e07a5f); stroke: #fff; stroke-width: 2; }
    .hub { fill: #b88a55; }
    .msg { font-size: 18px; font-weight: 800; fill: var(--ink, #4a3a32); opacity: 0; transition: opacity .2s; }
    .msg.show { opacity: 1; }
    .go {
      font: inherit; font-weight: 800; font-size: 1.4rem; min-height: 56px; padding: 12px 44px; border-radius: 999px; border: 0; cursor: pointer;
      background: var(--primary, #e07a5f); color: #fff; box-shadow: 0 4px 0 var(--primary-dark, #c8614a); touch-action: manipulation;
    }
    .go:active { transform: translateY(2px); box-shadow: 0 2px 0 var(--primary-dark, #c8614a); }
    .go:focus-visible { outline: 3px solid var(--honey, #f2cc8f); outline-offset: 3px; }
    .go[disabled] { opacity: .6; }
    .sub { margin: 0; font-size: .8rem; color: var(--ink-soft, #7a6558); }
  `,
})
export class CerrojoDiario implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly attempts = ATTEMPTS;
  protected readonly ticks = Array.from({ length: 12 }, (_, i) => i * 30);

  protected readonly attempt = signal(0);
  protected readonly angle = signal(0);
  protected readonly results = signal<number[]>([]);
  protected readonly feedback = signal('');
  protected readonly locked = signal(false);

  private readonly plan = computed(() => {
    const rnd = seededRandom(this.seed());
    const start = rnd() * 360;
    const centers = Array.from({ length: ATTEMPTS }, () => rnd() * 360);
    const dirs = Array.from({ length: ATTEMPTS }, () => (rnd() < 0.5 ? -1 : 1));
    return { start, centers, dirs };
  });

  protected readonly attemptShown = computed(() => Math.min(ATTEMPTS, this.attempt() + 1));
  protected readonly half = computed(() => this.halfFor(this.attempt()) );
  protected readonly arc = computed(() =>
    arcPath(this.plan().centers[Math.min(ATTEMPTS - 1, this.attempt())], this.half(), R),
  );
  private readonly total = computed(() => this.results().reduce((a, b) => a + b, 0));

  private raf = 0;
  private t0 = 0;
  private lastStop = 0;
  private startAngle = 0;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private last = -1;
  private destroyed = false;

  constructor() {
    effect(() => this.emitScore(this.total()));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      if (this.raf) cancelAnimationFrame(this.raf);
      if (this.timeout !== null) clearTimeout(this.timeout);
    });
  }

  ngOnInit(): void {
    this.beginAttempt(0);
  }

  protected tick(deg: number, r: number): { x: string; y: string } {
    const p = polar(deg, r);
    return { x: p.x.toFixed(1), y: p.y.toFixed(1) };
  }

  @HostListener('window:keydown', ['$event'])
  protected onKey(ev: KeyboardEvent): void {
    if (ev.code === 'Space' || ev.key === ' ') {
      ev.preventDefault();
      if (!ev.repeat) this.stop();
    }
  }

  protected stop(): void {
    const now = performance.now();
    if (this.locked() || now - this.lastStop < 200) return;
    this.lastStop = now;
    this.locked.set(true);
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;

    const n = this.attempt();
    const center = this.plan().centers[n];
    const half = this.halfFor(n);
    const raw = Math.abs((((this.angle() - center) % 360) + 360) % 360);
    const dist = Math.min(raw, 360 - raw);
    let pts = 0;
    if (dist <= half) {
      pts = 10 + Math.round(10 * (1 - dist / half));
      this.feedback.set(dist <= half * 0.3 ? '¡Clavado!' : 'Casi');
      this.audio.sfx('ok');
    } else {
      this.feedback.set('Fallaste');
      this.audio.sfx('bad');
    }
    this.results.update((r) => [...r, pts]);
    this.emitScore(this.total());

    this.timeout = setTimeout(() => {
      this.timeout = null;
      if (this.destroyed) return;
      this.feedback.set('');
      if (n + 1 >= ATTEMPTS) {
        this.complete.emit();
      } else {
        this.attempt.set(n + 1);
        this.beginAttempt(n + 1);
      }
    }, 900);
  }

  private halfFor(n: number): number {
    const width = 70 - (40 * Math.min(n, ATTEMPTS - 1)) / (ATTEMPTS - 1);
    return width / 2;
  }

  private beginAttempt(n: number): void {
    this.locked.set(false);
    this.startAngle = (this.plan().start + n * 77) % 360;
    this.t0 = performance.now();
    const speed = (120 + n * 50) * this.plan().dirs[n];
    const frame = (): void => {
      const el = (performance.now() - this.t0) / 1000;
      this.angle.set((((this.startAngle + speed * el) % 360) + 360) % 360);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private emitScore(n: number): void {
    if (n !== this.last) {
      this.last = n;
      this.score.emit(n);
    }
  }
}
