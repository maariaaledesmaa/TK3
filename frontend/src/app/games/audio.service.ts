import { Injectable, signal } from '@angular/core';

export type SfxKind = 'ok' | 'bad' | 'tick' | 'win';

const STORAGE_KEY = 'tk3.muted';
const MASTER_LEVEL = 0.1;

// Do mayor pentatónica (calma) y La menor pentatónica (tensión).
const CALM_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
const TENSE_SCALE = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];
const CALM_PATTERN = [0, 2, 3, 5, 3, 2, 1, 4];
const TENSE_PATTERN = [0, 2, 4, 3, 5, 3, 2, 1];

interface WindowWithWebkit {
  webkitAudioContext?: typeof AudioContext;
}

/** Audio 100% sintetizado con WebAudio: bucle tranquilo y modo tenso al final de la partida. */
@Injectable({ providedIn: 'root' })
export class AudioService {
  readonly muted = signal<boolean>(this.readMuted());

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private tension = false;
  private nextTime = 0;
  private step = 0;

  toggleMute(): void {
    const next = !this.muted();
    this.muted.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
    this.applyMaster();
  }

  start(): void {
    try {
      if (!this.ctx) {
        const Ctor: typeof AudioContext | undefined =
          typeof AudioContext !== 'undefined'
            ? AudioContext
            : (window as unknown as WindowWithWebkit).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      this.applyMaster();
      if (this.running) return;
      this.running = true;
      this.tension = false;
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.schedule(), 25);
    } catch {
      this.running = false;
    }
  }

  setTension(on: boolean): void {
    if (on === this.tension) return;
    this.tension = on;
    this.step = 0;
  }

  stop(): void {
    this.running = false;
    this.tension = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  sfx(kind: SfxKind): void {
    try {
      const ctx = this.ctx;
      const master = this.master;
      if (!ctx || !master || this.muted() || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.01;
      switch (kind) {
        case 'ok':
          this.tone(659.25, t, 0.12, 'sine', 0.9);
          this.tone(987.77, t + 0.07, 0.16, 'sine', 0.7);
          break;
        case 'bad':
          this.tone(196, t, 0.18, 'triangle', 0.9, 150);
          break;
        case 'tick':
          this.tone(1200, t, 0.04, 'sine', 0.4);
          break;
        case 'win':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
            this.tone(f, t + i * 0.11, 0.35, 'triangle', 0.8),
          );
          break;
      }
    } catch {
      /* ignorar */
    }
  }

  private readMuted(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private applyMaster(): void {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(this.muted() ? 0 : MASTER_LEVEL, now + 0.15);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;
    const bpm = this.tension ? 110 : 72;
    const eighth = 60 / bpm / 2;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + 0.1) {
      this.playStep(this.step, this.nextTime, eighth);
      this.nextTime += eighth;
      this.step++;
    }
  }

  private playStep(step: number, t: number, eighth: number): void {
    const tense = this.tension;
    const scale = tense ? TENSE_SCALE : CALM_SCALE;
    const pattern = tense ? TENSE_PATTERN : CALM_PATTERN;
    const f = scale[pattern[step % pattern.length]];
    this.tone(f, t, eighth * 1.6, tense ? 'sine' : 'triangle', 0.5);
    const inBar = step % 8;
    if (inBar === 0) {
      const root = tense ? 110 : 130.81;
      const fifth = tense ? 164.81 : 196.0;
      this.tone(root, t, eighth * 7, 'sine', 0.9);
      this.tone(fifth, t, eighth * 7, 'sine', 0.4);
    }
    if (tense && step % 2 === 0) {
      this.tone(1500, t, 0.03, 'sine', 0.25);
    }
  }

  /** Nota con envolvente suave (ataque corto, caída exponencial). */
  private tone(
    freq: number,
    t: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    endFreq?: number,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const attack = Math.min(0.03, dur / 3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
}
