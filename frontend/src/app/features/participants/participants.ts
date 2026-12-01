import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../core/errors';
import { Participant } from '../../core/models';
import { ParticipantService } from '../../core/participant.service';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../shared/avatar';
import { AvatarPicker } from '../../shared/avatar-picker';
import { Status } from '../../shared/status';

type Filter = 'todos' | 'activos' | 'inactivos';

/** Gestión de participantes: crear, consultar, editar y activar/desactivar (nunca borrar). */
@Component({
  selector: 'app-participants',
  imports: [ReactiveFormsModule, Avatar, AvatarPicker, Status],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>👥 Participantes</h1>
          <p class="muted">Desactivar no borra: conservan su historial y estadísticas, pero no entran en nuevos sorteos.</p>
        </div>
        <button type="button" class="btn primary" (click)="openNew()">＋ Nuevo participante</button>
      </div>

      @if (formOpen()) {
        <div class="card" style="margin-bottom:18px">
          <h2>{{ editing() ? 'Editar participante' : 'Nuevo participante' }}</h2>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="field">
              <label for="nick">Nick</label>
              <input id="nick" type="text" formControlName="nick" [class.invalid]="nickBad()" maxlength="24" />
              @if (editing()?.nick && isAccount()) { <div class="muted small">Este participante tiene cuenta: su nick se cambia desde el perfil.</div> }
              @if (nickBad()) { <div class="err">El nick debe tener 2-24 caracteres.</div> }
            </div>
            <div class="field">
              <label>Logo</label>
              <app-avatar-picker [value]="logo()" (valueChange)="logo.set($event)" />
            </div>
            <div class="field">
              <label class="check"><input type="checkbox" formControlName="active" /> Activo (puede jugar torneos)</label>
            </div>
            @if (formError()) { <div class="err" style="margin-bottom:10px">{{ formError() }}</div> }
            <div class="row">
              <button type="submit" class="btn primary" [disabled]="busy()">{{ editing() ? 'Guardar' : 'Crear' }}</button>
              <button type="button" class="btn ghost" (click)="formOpen.set(false)">Cancelar</button>
            </div>
          </form>
        </div>
      }

      <div class="row" style="margin-bottom:14px">
        @for (f of filters; track f) {
          <button type="button" class="btn small" [class.primary]="filter() === f" (click)="filter.set(f)">
            {{ f === 'todos' ? 'Todos' : f === 'activos' ? 'Activos' : 'Inactivos' }}
            ({{ count(f) }})
          </button>
        }
      </div>

      <app-status [loading]="loading()" [error]="error()" (retry)="load()" />

      @if (!loading() && !error()) {
        @if (shown().length === 0) {
          <div class="card empty"><span class="big-emoji">🫖</span>No hay participantes en esta vista.</div>
        } @else {
          <div class="grid cols-auto">
            @for (p of shown(); track p.id) {
              <div class="card part" [class.off]="!p.active">
                <app-avatar [logo]="p.logo" [size]="52" [inactive]="!p.active" />
                <div class="info">
                  <strong>{{ p.nick }}</strong>
                  <span class="chip" [class.ok]="p.active" [class.off]="!p.active">{{ p.active ? '● Activo' : '○ Inactivo' }}</span>
                </div>
                <div class="acts">
                  <button type="button" class="btn small" (click)="openEdit(p)">Editar</button>
                  <button type="button" class="btn small" [class.sage]="!p.active" (click)="toggle(p)">
                    {{ p.active ? 'Desactivar' : 'Activar' }}
                  </button>
                </div>
              </div>
            }
          </div>
        }
      }
    </div>
  `,
  styles: `
    .part { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: center; }
    .part.off { background: #f8f3ec; }
    .part.off strong { color: var(--ink-soft); }
    .info { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
    .acts { grid-column: 1 / -1; display: flex; gap: 8px; }
  `,
})
export class Participants {
  private readonly api = inject(ParticipantService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly filters: Filter[] = ['todos', 'activos', 'inactivos'];
  protected readonly filter = signal<Filter>('todos');
  protected readonly all = signal<Participant[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.all().filter((p) => (f === 'todos' ? true : f === 'activos' ? p.active : !p.active));
  });

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Participant | null>(null);
  protected readonly busy = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly logo = signal('taza');
  protected readonly form = this.fb.nonNullable.group({
    nick: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(24)]],
    active: [true],
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (list) => {
        this.all.set(list);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected count(f: Filter): number {
    return this.all().filter((p) => (f === 'todos' ? true : f === 'activos' ? p.active : !p.active)).length;
  }

  protected nickBad(): boolean {
    const c = this.form.controls.nick;
    return c.invalid && (c.dirty || c.touched);
  }

  protected isAccount(): boolean {
    return false; // la API lo valida; el aviso solo aparece si responde 409
  }

  protected openNew(): void {
    this.editing.set(null);
    this.form.reset({ nick: '', active: true });
    this.form.controls.nick.enable();
    this.logo.set('taza');
    this.formError.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(p: Participant): void {
    this.editing.set(p);
    this.form.reset({ nick: p.nick, active: p.active });
    this.logo.set(p.logo);
    this.formError.set(null);
    this.formOpen.set(true);
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { nick, active } = this.form.getRawValue();
    const editing = this.editing();
    this.busy.set(true);
    this.formError.set(null);
    const call = editing
      ? this.api.update(editing.id, { nick: nick.trim(), logo: this.logo(), active })
      : this.api.create({ nick: nick.trim(), logo: this.logo(), active });
    call.subscribe({
      next: () => {
        this.toast.ok(editing ? 'Participante actualizado' : 'Participante creado');
        this.busy.set(false);
        this.formOpen.set(false);
        this.load();
      },
      error: (e) => {
        this.formError.set(errorMessage(e));
        this.busy.set(false);
      },
    });
  }

  protected toggle(p: Participant): void {
    this.api.update(p.id, { active: !p.active }).subscribe({
      next: (updated) => {
        this.all.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.ok(updated.active ? `${updated.nick} vuelve a estar activo` : `${updated.nick} queda inactivo (se conserva su historial)`);
      },
      error: (e) => this.toast.error(errorMessage(e)),
    });
  }
}
