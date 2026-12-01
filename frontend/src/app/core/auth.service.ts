import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { TokenOut, User } from './models';

const TOKEN_KEY = 'tk3.token';
const USER_KEY = 'tk3.user';

/** Sesión del usuario: login, registro, perfil y cierre de sesión. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly user = signal<User | null>(this.readUser());
  readonly isLoggedIn = computed(() => this.user() !== null && this.token() !== null);

  token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  login(username: string, password: string): Observable<TokenOut> {
    return this.http.post<TokenOut>('/api/auth/login', { username, password }).pipe(tap((r) => this.store(r)));
  }

  register(body: { username: string; password: string; display_name?: string; avatar: string }): Observable<TokenOut> {
    return this.http.post<TokenOut>('/api/auth/register', body).pipe(tap((r) => this.store(r)));
  }

  updateProfile(body: Partial<Pick<User, 'username' | 'display_name' | 'bio' | 'avatar'>>): Observable<User> {
    return this.http.patch<User>('/api/auth/me', body).pipe(tap((u) => this.setUser(u)));
  }

  logout(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* sin almacenamiento disponible */
    }
    this.user.set(null);
    this.router.navigateByUrl('/login');
  }

  private store(r: TokenOut): void {
    try {
      localStorage.setItem(TOKEN_KEY, r.access_token);
    } catch {
      /* sin almacenamiento disponible */
    }
    this.setUser(r.user);
  }

  private setUser(u: User): void {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(u));
    } catch {
      /* sin almacenamiento disponible */
    }
    this.user.set(u);
  }

  private readUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw && localStorage.getItem(TOKEN_KEY) ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}
