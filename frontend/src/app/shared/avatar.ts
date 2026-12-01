import { Component, input } from '@angular/core';
import { emojiOf } from '../core/avatars';

/** Logo redondo de un participante (emoji cozy). */
@Component({
  selector: 'app-avatar',
  template: `<span class="av" [class.off]="inactive()" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * 0.55">{{ emoji(logo()) }}</span>`,
  styles: `
    .av { display: inline-grid; place-items: center; border-radius: 50%; background: var(--honey); flex: none; line-height: 1; }
    .av.off { filter: grayscale(1); opacity: .55; }
  `,
})
export class Avatar {
  readonly logo = input<string | null | undefined>('');
  readonly size = input(36);
  readonly inactive = input(false);
  protected readonly emoji = emojiOf;
}
