import { ChangeDetectionStrategy, Component, OnInit, effect, inject, input, output, signal } from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

interface Question {
  text: string;
  options: number[];
  answer: number;
}

/** Cuentas de la panadería: cálculo mental rápido con 3 opciones; cada vez más difícil. */
@Component({
  selector: 'app-game-cuentas-panaderia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">Aciertos: {{ correct() }}</p>
      <div class="ticket" [class.shake]="shake()">🥖 {{ q().text }} = ?</div>
      <div class="opts">
        @for (o of q().options; track $index) {
          <button type="button" class="opt" (pointerdown)="answer($event, o)">{{ o }}</button>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; }
    .hint { margin: 0; font-weight: 700; color: var(--ink-soft, #7a6558); }
    .ticket { background: #fffaf0; border: 2px dashed var(--honey, #f2cc8f); border-radius: 18px; padding: 18px 26px; font-size: clamp(1.6rem, 8vw, 2.4rem); font-weight: 800; }
    .ticket.shake { animation: sh .25s; }
    .opts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: 100%; max-width: 380px; }
    .opt { padding: 16px 0; font: inherit; font-size: 1.6rem; font-weight: 800; border-radius: 16px; border: 2px solid var(--line, #f0dfcc);
      background: #fff; cursor: pointer; touch-action: manipulation; user-select: none; }
    .opt:hover { background: var(--peach, #ffe3cf); }
    @keyframes sh { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
    @media (prefers-reduced-motion: reduce) { .ticket.shake { animation: none; } }
  `,
})
export class CuentasPanaderia implements OnInit {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  protected readonly q = signal<Question>({ text: '', options: [], answer: 0 });
  protected readonly correct = signal(0);
  protected readonly points = signal(0);
  protected readonly shake = signal(false);

  private rnd = seededRandom(1);
  private asked = 0;
  private last = -1;

  constructor() {
    effect(() => {
      const n = this.points();
      if (n !== this.last) {
        this.last = n;
        this.score.emit(n);
      }
    });
  }

  ngOnInit(): void {
    this.rnd = seededRandom(this.seed());
    this.next();
  }

  protected answer(ev: PointerEvent, value: number): void {
    ev.preventDefault();
    if (this.timeLeft() <= 0) return;
    if (value === this.q().answer) {
      this.audio.sfx('ok');
      this.correct.update((c) => c + 1);
      this.points.update((v) => v + 10);
    } else {
      this.audio.sfx('bad');
      this.points.update((v) => Math.max(0, v - 5));
      this.shake.set(true);
      setTimeout(() => this.shake.set(false), 260);
    }
    this.next();
  }

  private next(): void {
    const level = Math.min(3, Math.floor(this.asked / 3));
    this.asked++;
    const r = (max: number) => 1 + Math.floor(this.rnd() * max);
    let text: string;
    let answer: number;
    if (level === 0) {
      const a = r(9), b = r(9);
      text = `${a} + ${b}`; answer = a + b;
    } else if (level === 1) {
      const a = r(40) + 10, b = r(9);
      text = this.rnd() < 0.5 ? `${a} + ${b}` : `${a} − ${b}`;
      answer = text.includes('+') ? a + b : a - b;
    } else if (level === 2) {
      const a = r(8) + 1, b = r(8) + 1;
      text = `${a} × ${b}`; answer = a * b;
    } else {
      const a = r(9) + 2, b = r(9) + 2, c = r(9);
      text = `${a} × ${b} − ${c}`; answer = a * b - c;
    }
    const set = new Set<number>([answer]);
    while (set.size < 3) {
      const d = (r(6)) * (this.rnd() < 0.5 ? -1 : 1);
      if (answer + d >= 0) set.add(answer + d);
    }
    const options = [...set].sort(() => this.rnd() - 0.5);
    this.q.set({ text, options, answer });
  }
}
