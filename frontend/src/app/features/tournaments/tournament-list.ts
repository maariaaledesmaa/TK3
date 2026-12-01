import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/errors';
import { Tournament } from '../../core/models';
import { TournamentService } from '../../core/tournament.service';
import { Avatar } from '../../shared/avatar';
import { Status } from '../../shared/status';

export const STATUS_LABEL: Record<string, string> = {
  preparacion: 'En preparación',
  en_curso: 'Cuadro generado',
  finalizado: 'Finalizado 🔒',
};

@Component({
  selector: 'app-tournament-list',
  imports: [RouterLink, DatePipe, Avatar, Status],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>🏆 Torneos</h1>
          <p class="muted">Eliminación directa: el ganador avanza, el perdedor queda fuera.</p>
        </div>
        <a class="btn primary" routerLink="/torneos/nuevo">＋ Nuevo torneo</a>
      </div>

      <app-status [loading]="loading()" [error]="error()" (retry)="load()" />

      @if (!loading() && !error()) {
        @if (items().length === 0) {
          <div class="card empty"><span class="big-emoji">🍵</span>Aún no hay torneos. ¡Crea el primero!</div>
        } @else {
          <div class="grid cols-auto">
            @for (t of items(); track t.id) {
              <a class="card tcard" [routerLink]="['/torneos', t.id]">
                <div class="row" style="justify-content:space-between">
                  <span class="chip" [class.ok]="t.status === 'finalizado'" [class.warn]="t.status === 'preparacion'">{{ label(t.status) }}</span>
                  <span class="muted small">{{ t.created_at | date: 'dd/MM/yyyy' }}</span>
                </div>
                <h3>{{ t.name }}</h3>
                <p class="muted small">{{ t.participant_count }} participantes · {{ t.rounds_total }} rondas</p>
                @if (t.champion) {
                  <div class="row"><app-avatar [logo]="t.champion.logo" [size]="28" /> <strong>🏆 {{ t.champion.nick }}</strong></div>
                }
              </a>
            }
          </div>
        }
      }
    </div>
  `,
  styles: `
    .tcard { text-decoration: none; color: inherit; display: block; transition: transform .12s; }
    .tcard:hover { transform: translateY(-3px); }
  `,
})
export class TournamentList {
  private readonly api = inject(TournamentService);
  protected readonly items = signal<Tournament[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly label = (s: string) => STATUS_LABEL[s] ?? s;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }
}
