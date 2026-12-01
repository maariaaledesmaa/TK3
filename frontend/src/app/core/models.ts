/** Modelos de datos: describen el JSON que devuelve la API Python. */

export interface User {
  id: number;
  username: string;
  display_name: string;
  bio: string;
  avatar: string;
  participant_id: number | null;
}

export interface TokenOut {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Participant {
  id: number;
  nick: string;
  logo: string;
  active: boolean;
  created_at: string;
}

export interface ParticipantMini {
  id: number;
  nick: string;
  logo: string;
  active: boolean;
}

export type TournamentStatus = 'preparacion' | 'en_curso' | 'finalizado';

export interface Match {
  id: number;
  round_number: number;
  position: number;
  player1: ParticipantMini | null;
  player2: ParticipantMini | null;
  winner: ParticipantMini | null;
  status: 'pendiente' | 'resuelto';
  is_bye: boolean;
  minigame: string | null;
  score1: number | null;
  score2: number | null;
  played_at: string | null;
}

export interface Round {
  number: number;
  name: string;
  matches: Match[];
  completed: boolean;
}

export interface Podium {
  first: ParticipantMini | null;
  second: ParticipantMini | null;
  third: ParticipantMini[];
}

export interface Tournament {
  id: number;
  name: string;
  status: TournamentStatus;
  participant_count: number;
  rounds_total: number;
  bracket_size: number;
  champion: ParticipantMini | null;
  created_at: string;
  finished_at: string | null;
}

export interface TournamentDetail extends Tournament {
  participants: ParticipantMini[];
  rounds: Round[];
  podium: Podium | null;
}

export interface ResultIn {
  winner_id: number;
  minigame?: string | null;
  score1?: number | null;
  score2?: number | null;
}

export interface HistoryItem {
  match_id: number;
  round_number: number;
  round_name: string;
  player1: ParticipantMini | null;
  player2: ParticipantMini | null;
  winner: ParticipantMini | null;
  is_bye: boolean;
  minigame: string | null;
  score1: number | null;
  score2: number | null;
  played_at: string | null;
}

export interface ParticipantStats {
  participant: ParticipantMini;
  wins: number;
  losses: number;
  byes: number;
  played: number;
  win_rate: number;
  tournaments_played: number;
  tournaments_won: number;
}

export interface ParticipantHistoryItem {
  tournament_id: number;
  tournament_name: string;
  round_name: string;
  opponent: ParticipantMini | null;
  result: 'victoria' | 'derrota' | 'bye';
  minigame: string | null;
  score_own: number | null;
  score_opponent: number | null;
  played_at: string | null;
}

export interface ParticipantStatsDetail extends ParticipantStats {
  history: ParticipantHistoryItem[];
}
