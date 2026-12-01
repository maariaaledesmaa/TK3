import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AudioService } from './audio.service';
import { seededRandom } from './game-catalog';

interface Pt {
  x: number;
  y: number;
}
type Edge = readonly [number, number];

const W = 400;
const H = 300;
const N = 8;
const PAD = 26;
const COLORS = ['#E07A5F', '#F2CC8F', '#81B29A', '#9DB4C0', '#C8A2C8', '#F2A65A', '#E5989B', '#B5C99A'];

function orient(a: Pt, b: Pt, c: Pt): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** Pares de aristas que se cruzan (ignorando las que comparten extremo). */
function crossingPairs(pts: readonly Pt[], edges: readonly Edge[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const [a, b] = edges[i];
      const [c, d] = edges[j];
      if (a === c || a === d || b === c || b === d) continue;
      if (segmentsCross(pts[a], pts[b], pts[c], pts[d])) out.push([i, j]);
    }
  }
  return out;
}

function buildGraph(seed: number): { edges: Edge[]; pts: Pt[]; crossings: number } {
  const rnd = seededRandom(seed);
  const edges: Edge[] = [];
  for (let i = 0; i < N; i++) edges.push([i, (i + 1) % N]);

  // Cuerdas no entrelazadas sobre el ciclo (grafo plano).
  const cands: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    for (let j = i + 2; j < N; j++) {
      if (i === 0 && j === N - 1) continue;
      cands.push([i, j]);
    }
  }
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cands[i], cands[j]] = [cands[j], cands[i]];
  }
  const chords: [number, number][] = [];
  const target = 4 + Math.floor(rnd() * 2);
  for (const [i, j] of cands) {
    if (chords.length >= target) break;
    const interleaves = chords.some(([k, l]) => (i < k && k < j && j < l) || (k < i && i < l && l < j));
    if (!interleaves) chords.push([i, j]);
  }
  for (const c of chords) edges.push(c);

  // Posiciones desordenadas hasta tener al menos 3 cruces.
  let best: Pt[] = [];
  let bestCross = -1;
  for (let attempt = 0; attempt < 400; attempt++) {
    const pts: Pt[] = [];
    for (let i = 0; i < N; i++) {
      let p: Pt = { x: 0, y: 0 };
      for (let tries = 0; tries < 30; tries++) {
        p = { x: PAD + rnd() * (W - 2 * PAD), y: PAD + rnd() * (H - 2 * PAD) };
        if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 45)) break;
      }
      pts.push(p);
    }
    const c = crossingPairs(pts, edges).length;
    if (c > bestCross) {
      best = pts;
      bestCross = c;
    }
    if (c >= 3) break;
  }
  return { edges, pts: best, crossings: bestCross };
}

@Component({
  selector: 'app-game-ovillo-enredado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <p class="hint">
        Cruces: <strong [class.zero]="crossings() === 0">{{ crossings() }}</strong>
      </p>
      <svg
        #svg
        class="board"
        [attr.viewBox]="'0 0 ' + w + ' ' + h"
        role="img"
        aria-label="Tablero de hilos: arrastra los nudos para que no se crucen"
      >
        <rect x="0" y="0" [attr.width]="w" [attr.height]="h" rx="18" class="bg" />
        @for (e of lines(); track $index) {
          <line
            [attr.x1]="e.x1"
            [attr.y1]="e.y1"
            [attr.x2]="e.x2"
            [attr.y2]="e.y2"
            class="edge"
            [class.bad]="e.bad"
          />
        }
        @for (p of points(); track $index) {
          <g
            class="node"
            [class.drag]="dragging() === $index"
            (pointerdown)="down($event, $index)"
            (pointermove)="move($event, $index)"
            (pointerup)="up($event, $index)"
            (pointercancel)="up($event, $index)"
          >
            <circle [attr.cx]="p.x" [attr.cy]="p.y" r="26" class="hit" />
            <circle [attr.cx]="p.x" [attr.cy]="p.y" r="14" [attr.fill]="colors[$index]" class="ball" />
            <path [attr.d]="swirl(p)" class="swirl" />
          </g>
        }
      </svg>
      <p class="sub">Arrastra los nudos hasta que no quede ninguna línea roja.</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .hint { margin: 0; font-size: 1.1rem; color: var(--ink-soft, #7a6558); }
    .hint strong { font-size: 1.5rem; color: var(--primary-dark, #c8614a); }
    .hint strong.zero { color: #4f8f6f; }
    .board { width: 100%; max-width: 560px; height: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
    .bg { fill: #fbf1e0; stroke: #e6cfa8; stroke-width: 3; }
    .edge { stroke: #81b29a; stroke-width: 4; stroke-linecap: round; transition: stroke .15s; }
    .edge.bad { stroke: #d9534f; }
    .node { cursor: grab; }
    .node.drag { cursor: grabbing; }
    .hit { fill: transparent; }
    .ball { stroke: #fff; stroke-width: 3; filter: drop-shadow(0 2px 2px rgba(80,50,30,.35)); }
    .node.drag .ball { stroke: var(--primary-dark, #c8614a); }
    .swirl { fill: none; stroke: rgba(255,255,255,.7); stroke-width: 1.6; stroke-linecap: round; pointer-events: none; }
    .sub { margin: 0; font-size: .8rem; color: var(--ink-soft, #7a6558); text-align: center; }
  `,
})
export class OvilloEnredado {
  readonly seed = input.required<number>();
  readonly timeLeft = input.required<number>();
  readonly duration = input.required<number>();
  readonly score = output<number>();
  readonly complete = output<void>();

  private readonly audio = inject(AudioService);
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');

  protected readonly w = W;
  protected readonly h = H;
  protected readonly colors = COLORS;

  private readonly graph = computed(() => buildGraph(this.seed()));
  protected readonly points = linkedSignal<Pt[]>(() => this.graph().pts);
  protected readonly dragging = signal<number | null>(null);
  private readonly solvedScore = signal<number | null>(null);

  private readonly pairs = computed(() => crossingPairs(this.points(), this.graph().edges));
  protected readonly crossings = computed(() => this.pairs().length);
  protected readonly lines = computed(() => {
    const pts = this.points();
    const bad = new Set<number>();
    for (const [i, j] of this.pairs()) {
      bad.add(i);
      bad.add(j);
    }
    return this.graph().edges.map(([a, b], i) => ({
      x1: pts[a].x,
      y1: pts[a].y,
      x2: pts[b].x,
      y2: pts[b].y,
      bad: bad.has(i),
    }));
  });

  private readonly points$ = computed(() => {
    const solved = this.solvedScore();
    if (solved !== null) return solved;
    const init = Math.max(1, this.graph().crossings);
    return Math.max(0, Math.round(40 * (1 - this.crossings() / init)));
  });

  private last = -1;
  private prevCross = -1;

  constructor() {
    effect(() => this.emitScore(this.points$()));
    inject(DestroyRef).onDestroy(() => this.dragging.set(null));
  }

  protected swirl(p: Pt): string {
    return `M ${p.x - 8} ${p.y - 2} Q ${p.x} ${p.y - 9} ${p.x + 8} ${p.y - 2} M ${p.x - 9} ${p.y + 3} Q ${p.x} ${p.y - 3} ${p.x + 9} ${p.y + 3}`;
  }

  protected down(ev: PointerEvent, i: number): void {
    if (this.solvedScore() !== null) return;
    ev.preventDefault();
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
    this.dragging.set(i);
  }

  protected move(ev: PointerEvent, i: number): void {
    if (this.dragging() !== i || this.solvedScore() !== null) return;
    const svg = this.svg().nativeElement;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const local = pt.matrixTransform(ctm.inverse());
    const x = Math.min(W - 16, Math.max(16, local.x));
    const y = Math.min(H - 16, Math.max(16, local.y));
    this.points.update((ps) => ps.map((p, k) => (k === i ? { x, y } : p)));
    const c = this.crossings();
    if (c !== this.prevCross) {
      if (this.prevCross > c) this.audio.sfx('tick');
      this.prevCross = c;
    }
    if (c === 0) this.solve();
  }

  protected up(ev: PointerEvent, i: number): void {
    if (this.dragging() === i) this.dragging.set(null);
    const el = ev.currentTarget as Element;
    if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
  }

  private solve(): void {
    if (this.solvedScore() !== null) return;
    const d = Math.max(1, this.duration());
    const t = Math.max(0, this.timeLeft());
    this.solvedScore.set(60 + Math.round((t / d) * 40));
    this.dragging.set(null);
    this.audio.sfx('ok');
    this.emitScore(this.points$());
    this.complete.emit();
  }

  private emitScore(n: number): void {
    if (n !== this.last) {
      this.last = n;
      this.score.emit(n);
    }
  }
}
