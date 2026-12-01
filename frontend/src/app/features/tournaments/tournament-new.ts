import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/errors';
import { Participant } from '../../core/models';
import { ParticipantService } from '../../core/participant.service';
import { ToastService } from '../../core/toast.service';
import { TournamentService } from '../../core/tournament.service';
import { ParticipantPicker } from '../../shared/participant-picker';
import { Status } from '../../shared/status';

/** Crear torneo: nombre + selección de participantes ACTIVOS (mínimo 2). */
@Component({
  selector: 'app-tournament-new',
  imports: [FormsModule, RouterLink, ParticipantPicker, Status],
  template: `
    <div class="page" style="max-width:760px">
      <div class="page-head">
        <h1>＋ Nuevo torneo</h1>
        <a class="btn ghost" routerLink="/torneos">← Volver</a>
      </div>

      <app-status [loading]="loading()" [error]="loadError()" (retry)="load()" />

      @if (!loading() && !loadError()) {
        <div class="card">
          <div class="field">
            <label for="n">Nombre del torneo</label>
            <input id="n" type="text" [ngModel]="name()" (ngModelChange)="name.set($event)" maxlength="80" placeholder="Copa de la merienda" />
          </div>

          <div class="field">
            <label>Participantes (solo activos)</label>
            <app-participant-picker [participants]="participants()" [selected]="selected()" (selectedChange)="selected.set($event)" />
          </div>

          @if (hint()) { <p class="muted small">{{ hint() }}</p> }
          @if (error()) { <div class="err" style="margin-bottom:10px">{{ error() }}</div> }

          <button type="button" class="btn primary" [disabled]="!!hint() || busy()" (click)="create()">Crear torneo</button>
        </div>
      }
    </div>
  `,
})
export class TournamentNew {
  private readonly participantsApi = inject(ParticipantService);
  private readonly api = inject(TournamentService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly participants = signal<Participant[]>([]);
  protected readonly selected = signal<number[]>([]);
  protected readonly name = signal('');
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly hint = computed(() => {
    if (this.name().trim().length < 3) return 'Escribe un nombre de al menos 3 caracteres.';
    if (this.selected().length < 2) return 'Selecciona al menos 2 participantes.';
    return '';
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.participantsApi.list().subscribe({
      next: (list) => {
        this.participants.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.loadError.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected create(): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.create(this.name().trim(), this.selected()).subscribe({
      next: (t) => {
        this.toast.ok('Torneo creado. Ahora puedes generar el cuadro.');
        this.router.navigate(['/torneos', t.id]);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.busy.set(false);
      },
    });
  }
}
