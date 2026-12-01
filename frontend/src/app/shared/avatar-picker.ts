import { Component, model } from '@angular/core';
import { AVATARS } from '../core/avatars';

/** Selector de icono cozy (logo/avatar). Se usa con [(value)]. */
@Component({
  selector: 'app-avatar-picker',
  template: `
    <div class="grid" role="radiogroup" aria-label="Elige un icono">
      @for (a of avatars; track a.key) {
        <button type="button" class="opt" role="radio" [attr.aria-checked]="value() === a.key"
          [class.on]="value() === a.key" [title]="a.label" (click)="value.set(a.key)">{{ a.emoji }}</button>
      }
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 8px; }
    .opt { font-size: 1.6rem; padding: 6px 0; border: 2px solid var(--line); border-radius: 14px; background: #fffdf9; cursor: pointer; }
    .opt:hover { background: var(--peach); }
    .opt.on { border-color: var(--primary); background: var(--peach); box-shadow: 0 0 0 3px rgba(224, 122, 95, .2); }
  `,
})
export class AvatarPicker {
  readonly value = model<string>('taza');
  protected readonly avatars = AVATARS;
}
