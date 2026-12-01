import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/errors';
import { AvatarPicker } from '../../shared/avatar-picker';

/** Login y registro (la ruta indica el modo con data.mode). */
@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink, AvatarPicker],
  template: `
    <div class="wrap">
      <div class="card box">
        <div class="center">
          <div class="logo">🍵</div>
          <h1>TK3 · KO Cozy</h1>
          <p class="muted">Torneos de eliminación directa con minijuegos acogedores.</p>
        </div>

        <h2>{{ register ? 'Crear cuenta' : 'Entrar' }}</h2>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="u">Usuario</label>
            <input id="u" type="text" formControlName="username" autocomplete="username" [class.invalid]="bad('username')" />
            @if (bad('username')) { <div class="err">Mínimo 3 caracteres (letras, números, . _ -)</div> }
          </div>

          @if (register) {
            <div class="field">
              <label for="d">Nombre para mostrar (opcional)</label>
              <input id="d" type="text" formControlName="display_name" />
            </div>
          }

          <div class="field">
            <label for="p">Contraseña</label>
            <input id="p" type="password" formControlName="password" [autocomplete]="register ? 'new-password' : 'current-password'" [class.invalid]="bad('password')" />
            @if (bad('password')) { <div class="err">Mínimo 6 caracteres</div> }
          </div>

          @if (register) {
            <div class="field">
              <label>Elige tu icono</label>
              <app-avatar-picker [value]="avatar()" (valueChange)="avatar.set($event)" />
            </div>
          }

          @if (error()) { <div class="err" style="margin-bottom:10px">{{ error() }}</div> }

          <button type="submit" class="btn primary big" style="width:100%; justify-content:center" [disabled]="busy()">
            {{ busy() ? 'Un momento…' : register ? 'Crear cuenta' : 'Entrar' }}
          </button>
        </form>

        <p class="center muted" style="margin-top:16px">
          @if (register) { ¿Ya tienes cuenta? <a routerLink="/login">Entra aquí</a> }
          @else { ¿Primera vez? <a routerLink="/registro">Crea tu cuenta</a> }
        </p>
      </div>
    </div>
  `,
  styles: `
    .wrap { min-height: 100vh; display: grid; place-items: center; padding: 20px; }
    .box { width: min(440px, 100%); padding: 28px; }
    .logo { font-size: 3rem; }
  `,
})
export class AuthPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly register = inject(ActivatedRoute).snapshot.data['mode'] === 'register';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly avatar = signal('taza');

  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[A-Za-z0-9_.\-]{3,30}$/)]],
    display_name: [''],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected bad(name: 'username' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.dirty || c.touched);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { username, password, display_name } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    const call = this.register
      ? this.auth.register({ username, password, display_name: display_name || undefined, avatar: this.avatar() })
      : this.auth.login(username, password);
    call.subscribe({
      next: () => this.router.navigateByUrl('/torneos'),
      error: (e) => {
        this.error.set(errorMessage(e));
        this.busy.set(false);
      },
    });
  }
}
