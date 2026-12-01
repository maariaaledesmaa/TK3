import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ParticipantStats, ParticipantStatsDetail } from './models';

/** Servicio de informes: victorias/derrotas e historial por participante. */
@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly http = inject(HttpClient);

  participants(): Observable<ParticipantStats[]> {
    return this.http.get<ParticipantStats[]>('/api/stats/participants');
  }

  participant(id: number): Observable<ParticipantStatsDetail> {
    return this.http.get<ParticipantStatsDetail>(`/api/stats/participants/${id}`);
  }
}
