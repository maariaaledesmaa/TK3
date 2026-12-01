import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HistoryItem, ResultIn, Tournament, TournamentDetail } from './models';

/** Servicio de torneos: crear, consultar, generar cuadro, registrar resultados e historial. */
@Injectable({ providedIn: 'root' })
export class TournamentService {
  private readonly http = inject(HttpClient);

  list(): Observable<Tournament[]> {
    return this.http.get<Tournament[]>('/api/tournaments');
  }

  get(id: number): Observable<TournamentDetail> {
    return this.http.get<TournamentDetail>(`/api/tournaments/${id}`);
  }

  create(name: string, participantIds: number[]): Observable<TournamentDetail> {
    return this.http.post<TournamentDetail>('/api/tournaments', { name, participant_ids: participantIds });
  }

  setParticipants(id: number, participantIds: number[]): Observable<TournamentDetail> {
    return this.http.put<TournamentDetail>(`/api/tournaments/${id}/participants`, { participant_ids: participantIds });
  }

  generateBracket(id: number): Observable<TournamentDetail> {
    return this.http.post<TournamentDetail>(`/api/tournaments/${id}/bracket`, {});
  }

  registerResult(tournamentId: number, matchId: number, result: ResultIn): Observable<TournamentDetail> {
    return this.http.post<TournamentDetail>(`/api/tournaments/${tournamentId}/matches/${matchId}/result`, result);
  }

  history(id: number): Observable<HistoryItem[]> {
    return this.http.get<HistoryItem[]>(`/api/tournaments/${id}/history`);
  }
}
