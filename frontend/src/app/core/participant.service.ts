import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Participant } from './models';

/** Servicio de participantes: única puerta de comunicación con /api/participants. */
@Injectable({ providedIn: 'root' })
export class ParticipantService {
  private readonly http = inject(HttpClient);

  list(active?: boolean): Observable<Participant[]> {
    let params = new HttpParams();
    if (active !== undefined) params = params.set('active', active);
    return this.http.get<Participant[]>('/api/participants', { params });
  }

  create(body: { nick: string; logo: string; active: boolean }): Observable<Participant> {
    return this.http.post<Participant>('/api/participants', body);
  }

  update(id: number, body: Partial<Pick<Participant, 'nick' | 'logo' | 'active'>>): Observable<Participant> {
    return this.http.patch<Participant>(`/api/participants/${id}`, body);
  }
}
