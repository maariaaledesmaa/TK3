import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { errorMessage } from '../../core/errors';
import { ParticipantStats, ParticipantStatsDetail } from '../../core/models';
import { StatsService } from '../../core/stats.service';
import { gameInfo } from '../../games/game-catalog';
import { Avatar } from '../../shared/avatar';
import { Status } from '../../shared/status';

/** Informes: victorias/derrotas por participante, torneos ganados e historial personal. */
@Component({
  selector: 'app-stats',
  imports: [DatePipe, Avatar, Status],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>📊 Estadísticas</h1>
          <p class="muted">Los pases BYE no cuentan como victoria. Los participantes inactivos conservan sus datos.</p>
        </div>
      </div>

      <app-status [loading]="loading()" [error]="error()" (retry)="load()" />

      @if (!loading() && !error()) {
        @if (rows().length === 0) {
          <div class="card empty"><span class="big-emoji">📭</span>Aún no hay participantes.</div>
        } @else {
          <div class="card table-wrap">
            <table class="tbl">
              <thead>
                <tr><th>#</th><th>Participante</th><th class="num">Victorias</th><th class="num">Derrotas</th><th class="num">BYE</th><th class="num">% vict.</th><th class="num">Torneos</th><th class="num">🏆 Ganados</th></tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.participant.id; let i = $index) {
                  <tr class="clickable" [class.selected]="detail()?.participant?.id === r.participant.id" (click)="open(r)">
                    <td>{{ i + 1 }}</td>
                    <td>
                      <span class="row"><app-avatar [logo]="r.participant.logo" [size]="30" [inactive]="!r.participant.active" />
                        <strong>{{ r.participant.nick }}</strong>
                        @if (!r.participant.active) { <span class="chip off">Inactivo</span> }</span>
                    </td>
                    <td class="num"><strong>{{ r.wins }}</strong></td>
                    <td class="num">{{ r.losses }}</td>
                    <td class="num">{{ r.byes }}</td>
                    <td class="num">{{ r.played ? r.win_rate + '%' : '—' }}</td>
                    <td class="num">{{ r.tournaments_played }}</td>
                    <td class="num">{{ r.tournaments_won }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="muted small" style="margin-top:8px">Pulsa una fila para ver el historial de combates de ese participante.</p>
        }

        @if (detailLoading()) {
          <app-status [loading]="true" />
        } @else if (detail(); as d) {
          <div class="card" style="margin-top:18px">
            <h2>Historial de {{ d.participant.nick }}</h2>
            @if (d.history.length === 0) {
              <div class="empty">Todavía no ha jugado ningún combate.</div>
            } @else {
              <div class="table-wrap">
                <table class="tbl">
                  <thead><tr><th>Torneo</th><th>Ronda</th><th>Rival</th><th>Resultado</th><th>Minijuego</th><th>Marcador</th><th>Fecha</th></tr></thead>
                  <tbody>
                    @for (h of d.history; track $index) {
                      <tr>
                        <td>{{ h.tournament_name }}</td>
                        <td>{{ h.round_name }}</td>
                        <td>{{ h.opponent?.nick ?? '—' }}</td>
                        <td>
                          <span class="chip" [class.ok]="h.result === 'victoria'" [class.warn]="h.result === 'bye'" [class.off]="h.result === 'derrota'">
                            {{ h.result === 'victoria' ? 'Victoria' : h.result === 'derrota' ? 'Derrota' : 'Pase BYE' }}
                          </span>
                        </td>
                        <td>{{ h.minigame ? game(h.minigame) : '—' }}</td>
                        <td>@if (h.score_own !== null && h.score_opponent !== null) { {{ h.score_own }} – {{ h.score_opponent }} } @else { — }</td>
                        <td class="muted small">{{ h.played_at | date: 'dd/MM HH:mm' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }
      }
    </div>
  `,
})
export class Stats {
  private readonly api = inject(StatsService);
  protected readonly rows = signal<ParticipantStats[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly detail = signal<ParticipantStatsDetail | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly game = (k: string) => gameInfo(k).name;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.participants().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected open(r: ParticipantStats): void {
    this.detailLoading.set(true);
    this.api.participant(r.participant.id).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.detailLoading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.detailLoading.set(false);
      },
    });
  }
}
