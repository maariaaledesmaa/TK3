import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/errors';
import { ToastService } from '../../core/toast.service';
import { Avatar } from '../../shared/avatar';
import { AvatarPicker } from '../../shared/avatar-picker';

/** Perfil cozy: usuario, nombre, biografía y avatar (que es también el logo de su participante). */
@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, AvatarPicker, Avatar],
  template: `
    <div class="page" style="max-width:640px">
      <div class="page-head">
        <h1>Mi perfil</h1>
      </div>
      <div class="card">
        <div class="row" style="margin-bottom:16px">
          <app-avatar [logo]="avatar()" [size]="64" />
          <div>
            <strong>{{ form.controls.display_name.value }}</strong>
            <div class="muted">&#64;{{ form.controls.username.value }}</div>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="field">
            <label for="u">Usuario (también es tu nick de participante)</label>
            <input id="u" type="text" formControlName="username" />
          </div>
          <div class="field">
            <label for="d">Nombre para mostrar</label>
            <input id="d" type="text" formControlName="display_name" />
          </div>
          <div class="field">
            <label for="b">Biografía</label>
            <textarea id="b" formControlName="bio" maxlength="280" placeholder="Cuéntanos algo sobre ti…"></textarea>
          </div>
          <div class="field">
            <label>Avatar</label>
            <app-avatar-picker [value]="avatar()" (valueChange)="avatar.set($event)" />
          </div>
          @if (error()) { <div class="err" style="margin-bottom:10px">{{ error() }}</div> }
          <button type="submit" class="btn primary" [disabled]="form.invalid || busy()">Guardar cambios</button>
        </form>
      </div>
    </div>
  `,
})
export class Profile {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly me = this.auth.user();
  protected readonly avatar = signal(this.me?.avatar ?? 'taza');

  protected readonly form = this.fb.nonNullable.group({
    username: [this.me?.username ?? '', [Validators.required, Validators.pattern(/^[A-Za-z0-9_.\-]{3,30}$/)]],
    display_name: [this.me?.display_name ?? '', [Validators.required, Validators.maxLength(60)]],
    bio: [this.me?.bio ?? '', [Validators.maxLength(280)]],
  });

  protected save(): void {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.updateProfile({ ...this.form.getRawValue(), avatar: this.avatar() }).subscribe({
      next: () => {
        this.toast.ok('Perfil actualizado');
        this.busy.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.busy.set(false);
      },
    });
  }
}
