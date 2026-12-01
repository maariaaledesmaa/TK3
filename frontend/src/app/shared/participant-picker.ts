import { Component, computed, input, model } from '@angular/core';
import { Participant } from '../core/models';
import { Avatar } from './avatar';

/** Selector de participantes para un torneo. Solo se ofrecen los ACTIVOS; los inactivos se listan aparte, deshabilitados. */
@Component({
  selector: 'app-participant-picker',
  imports: [Avatar],
  template: `
    <div class="head">
      <strong>{{ selected().length }} seleccionados</strong>
      <span class="row">
        <button type="button" class="btn small" (click)="selectAll()">Todos los activos</button>
        <button type="button" class="btn small ghost" (click)="selected.set([])">Ninguno</button>
      </span>
    </div>

    @if (active().length === 0) {
      <p class="muted">No hay participantes activos. Crea o activa alguno en «Participantes».</p>
    }

    <div class="list">
      @for (p of active(); track p.id) {
        <label class="item" [class.on]="isSelected(p.id)">
          <input type="checkbox" [checked]="isSelected(p.id)" (change)="toggle(p.id)" />
          <app-avatar [logo]="p.logo" [size]="30" />
          <span>{{ p.nick }}</span>
        </label>
      }
    </div>

    @if (inactive().length) {
      <p class="muted small" style="margin-top:14px">
        En pausa (inactivos, no entran en el sorteo): {{ inactiveNicks() }}
      </p>
    }
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
    .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
    .item { display: flex; align-items: center; gap: 8px; margin: 0; padding: 8px 12px; border: 2px solid var(--line); border-radius: 14px; background: #fffdf9; cursor: pointer; }
    .item.on { border-color: var(--sage); background: #eaf4ee; }
  `,
})
export class ParticipantPicker {
  readonly participants = input.required<Participant[]>();
  readonly selected = model<number[]>([]);

  protected readonly active = computed(() => this.participants().filter((p) => p.active));
  protected readonly inactive = computed(() => this.participants().filter((p) => !p.active));
  protected readonly inactiveNicks = computed(() => this.inactive().map((p) => p.nick).join(', '));

  protected isSelected(id: number): boolean {
    return this.selected().includes(id);
  }

  protected toggle(id: number): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  protected selectAll(): void {
    this.selected.set(this.active().map((p) => p.id));
  }
}
