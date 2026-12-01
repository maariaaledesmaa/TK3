import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/errors';
import { HistoryItem, ParticipantMini, Participant, TournamentDetail } from '../../core/models';
import { ParticipantService } from '../../core/participant.service';
import { ToastService } from '../../core/toast.service';
import { TournamentService } from '../../core/tournament.service';
import { gameInfo } from '../../games/game-catalog';
import { Avatar } from '../../shared/avatar';
import { ParticipantPicker } from '../../shared/participant-picker';
import { Status } from '../../shared/status';
import { Bracket } from './bracket';
import { STATUS_LABEL } from './tournament-list';

type Tab = 'cuadro' | 'historial' | 'podio';

@Component({
  selector: 'app-tournament-detail',
  imports: [RouterLink, DatePipe, Avatar, Status, Bracket, ParticipantPicker],
  template: `
    <div class="page">
      <app-status [loading]="loading()" [error]="error()" (retry)="load()" />

      @if (t(); as t) {
        <div class="page-head">
          <div>
            <a routerLink="/torneos" class="muted small">← Todos los torneos</a>
            <h1>{{ t.name }}</h1>
            <div class="row">
              <span class="chip" [class.ok]="t.status === 'finalizado'" [class.warn]="t.status === 'preparacion'">{{ label(t.status) }}</span>
              <span class="muted small">{{ t.participant_count }} participantes · {{ t.rounds_total }} rondas · cuadro de {{ t.bracket_size }}</span>
            </div>
          </div>
        </div>

        @if (t.status === 'finalizado' && t.champion) {
          <div class="card banner">
            <div class="trophy">🏆</div>
            <div>
              <div class="muted small">Torneo finalizado y cerrado a cambios</div>
              <h2 style="margin:0">¡{{ t.champion.nick }} es el campeón!</h2>
            </div>
            <app-avatar [logo]="t.champion.logo" [size]="56" />
          </div>
        }

        @if (t.status === 'preparacion') {
          <div class="card">
            <h2>Preparación</h2>
            <p class="muted">El cuadro aún no está generado. Los emparejamientos se sortean al azar; si el número de participantes no es potencia de 2, algunos pasan de ronda con un <strong>BYE</strong>.</p>

            @if (editing()) {
              <app-participant-picker [participants]="allParticipants()" [selected]="selected()" (selectedChange)="selected.set($event)" />
              <div class="row" style="margin-top:12px">
                <button type="button" class="btn primary" [disabled]="busy() || selected().length < 2" (click)="saveParticipants()">Guardar participantes</button>
                <button type="button" class="btn ghost" (click)="editing.set(false)">Cancelar</button>
              </div>
            } @else {
              <div class="row" style="margin-bottom:14px">
                @for (p of t.participants; track p.id) {
                  <span class="chip"><app-avatar [logo]="p.logo" [size]="22" /> {{ p.nick }}</span>
                }
              </div>
              <div class="row">
                <button type="button" class="btn primary big" [disabled]="busy()" (click)="generate()">🎲 Generar cuadro</button>
                <button type="button" class="btn" (click)="startEditing()">Cambiar participantes</button>
              </div>
            }
          </div>
        } @else {
          <div class="row" style="margin-bottom:14px">
            <button type="button" class="btn small" [class.primary]="tab() === 'cuadro'" (click)="tab.set('cuadro')">Cuadro</button>
            <button type="button" class="btn small" [class.primary]="tab() === 'historial'" (click)="openHistory()">Historial de combates</button>
            @if (t.podium) {
              <button type="button" class="btn small" [class.primary]="tab() === 'podio'" (click)="tab.set('podio')">Podio</button>
            }
          </div>

          @switch (tab()) {
            @case ('cuadro') {
              <div class="card"><app-bracket [tournament]="t" [canPlay]="t.status === 'en_curso'" /></div>
              @if (t.status === 'en_curso') {
                <p class="muted small" style="margin-top:10px">Pulsa «Resolver» en un combate pendiente para jugarlo o registrar su ganador. Cuando se resuelve toda la ronda, la siguiente se genera sola.</p>
              }
            }
            @case ('historial') {
              <div class="card">
                <app-status [loading]="histLoading()" [error]="histError()" (retry)="loadHistory()" />
                @if (!histLoading() && !histError()) {
                  @if (history().length === 0) {
                    <div class="empty">Todavía no hay combates resueltos.</div>
                  } @else {
                    <div class="table-wrap">
                      <table class="tbl">
                        <thead><tr><th>Ronda</th><th>Combate</th><th>Ganador</th><th>Minijuego</th><th>Marcador</th><th>Fecha</th></tr></thead>
                        <tbody>
                          @for (h of history(); track h.match_id) {
                            <tr>
                              <td>{{ h.round_name }}</td>
                              <td>{{ h.player1?.nick }} @if (h.player2) { vs {{ h.player2.nick }} } @else { <span class="chip ok">Pase BYE</span> }</td>
                              <td><strong>{{ h.winner?.nick }}</strong></td>
                              <td>{{ h.minigame ? game(h.minigame) : '—' }}</td>
                              <td>@if (h.score1 !== null && h.score2 !== null) { {{ h.score1 }} – {{ h.score2 }} } @else { — }</td>
                              <td class="muted small">{{ h.played_at | date: 'dd/MM HH:mm' }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                }
              </div>
            }
            @case ('podio') {
              @if (t.podium; as p) {
                <div class="card podium">
                  <div class="step s2"><span>🥈</span>@if (p.second) { <app-avatar [logo]="p.second.logo" [size]="48" /> <strong>{{ p.second.nick }}</strong> }</div>
                  <div class="step s1"><span>🥇</span>@if (p.first) { <app-avatar [logo]="p.first.logo" [size]="60" /> <strong>{{ p.first.nick }}</strong> }</div>
                  <div class="step s3"><span>🥉</span>@for (x of p.third; track x.id) { <app-avatar [logo]="x.logo" [size]="42" /> <strong>{{ x.nick }}</strong> } @empty { <span class="muted small">—</span> }</div>
                </div>
              }
            }
          }
        }
      }
    </div>
  `,
  styles: `
    .banner { display: flex; align-items: center; gap: 16px; background: #fff8e1; border-color: var(--honey); margin-bottom: 16px; }
    .trophy { font-size: 3rem; }
    .podium { display: flex; justify-content: center; align-items: flex-end; gap: 14px; padding-top: 30px; }
    .step { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 18px; border-radius: 16px 16px 0 0; background: var(--peach); min-width: 130px; text-align: center; }
    .step span { font-size: 2rem; }
    .s1 { min-height: 190px; background: var(--honey); } .s2 { min-height: 150px; } .s3 { min-height: 120px; }
  `,
})
export class TournamentDetailPage {
  private readonly api = inject(TournamentService);
  private readonly participantsApi = inject(ParticipantService);
  private readonly toast = inject(ToastService);

  /** Viene de la ruta /torneos/:id (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly t = signal<TournamentDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly tab = signal<Tab>('cuadro');

  protected readonly history = signal<HistoryItem[]>([]);
  protected readonly histLoading = signal(false);
  protected readonly histError = signal<string | null>(null);

  protected readonly editing = signal(false);
  protected readonly allParticipants = signal<Participant[]>([]);
  protected readonly selected = signal<number[]>([]);

  protected readonly label = (s: string) => STATUS_LABEL[s] ?? s;
  protected readonly game = (k: string) => gameInfo(k).name;
  protected readonly hasPodium = computed(() => !!this.t()?.podium);

  constructor() {
    effect(() => {
      this.id();
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get(Number(this.id())).subscribe({
      next: (d) => {
        this.t.set(d);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected generate(): void {
    this.busy.set(true);
    this.api.generateBracket(Number(this.id())).subscribe({
      next: (d) => {
        this.t.set(d);
        this.busy.set(false);
        this.toast.ok('Cuadro generado. ¡Que empiece el torneo!');
      },
      error: (e) => {
        this.toast.error(errorMessage(e));
        this.busy.set(false);
      },
    });
  }

  protected startEditing(): void {
    this.selected.set((this.t()?.participants ?? []).map((p: ParticipantMini) => p.id));
    this.participantsApi.list().subscribe({
      next: (list) => {
        this.allParticipants.set(list);
        this.editing.set(true);
      },
      error: (e) => this.toast.error(errorMessage(e)),
    });
  }

  protected saveParticipants(): void {
    this.busy.set(true);
    this.api.setParticipants(Number(this.id()), this.selected()).subscribe({
      next: (d) => {
        this.t.set(d);
        this.editing.set(false);
        this.busy.set(false);
        this.toast.ok('Participantes actualizados');
      },
      error: (e) => {
        this.toast.error(errorMessage(e));
        this.busy.set(false);
      },
    });
  }

  protected openHistory(): void {
    this.tab.set('historial');
    this.loadHistory();
  }

  protected loadHistory(): void {
    this.histLoading.set(true);
    this.histError.set(null);
    this.api.history(Number(this.id())).subscribe({
      next: (h) => {
        this.history.set(h);
        this.histLoading.set(false);
      },
      error: (e) => {
        this.histError.set(errorMessage(e));
        this.histLoading.set(false);
      },
    });
  }
}
