"""Estadísticas: se calculan siempre a partir de los combates guardados (nada duplicado)."""
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import schemas
from ..errors import DomainError
from ..models import PREPARACION, RESUELTO, Match, Participant, Tournament, TournamentEntry
from .tournaments import _mini, round_name, rounds_total


def _build(db: Session):
    participants = list(db.scalars(select(Participant)))
    resolved = list(db.scalars(select(Match).where(Match.status == RESUELTO)))
    tournaments = {t.id: t for t in db.scalars(select(Tournament))}
    entries = list(db.scalars(select(TournamentEntry)))
    return participants, resolved, tournaments, entries


def _stats_for(p: Participant, resolved, tournaments, entries) -> schemas.ParticipantStats:
    wins = losses = byes = 0
    for m in resolved:
        if m.is_bye:
            if m.player1_id == p.id:
                byes += 1
        elif p.id in (m.player1_id, m.player2_id):
            if m.winner_id == p.id:
                wins += 1
            else:
                losses += 1
    played = wins + losses
    t_played = sum(
        1 for e in entries
        if e.participant_id == p.id and tournaments[e.tournament_id].status != PREPARACION
    )
    t_won = sum(1 for t in tournaments.values() if t.champion_id == p.id)
    return schemas.ParticipantStats(
        participant=_mini(p), wins=wins, losses=losses, byes=byes, played=played,
        win_rate=round(wins / played * 100, 1) if played else 0.0,
        tournaments_played=t_played, tournaments_won=t_won,
    )


def all_participant_stats(db: Session) -> list[schemas.ParticipantStats]:
    participants, resolved, tournaments, entries = _build(db)
    rows = [_stats_for(p, resolved, tournaments, entries) for p in participants]
    rows.sort(key=lambda r: (-r.wins, -r.win_rate, r.losses, r.participant.nick.lower()))
    return rows


def participant_stats_detail(db: Session, participant_id: int) -> schemas.ParticipantStatsDetail:
    participants, resolved, tournaments, entries = _build(db)
    p = next((x for x in participants if x.id == participant_id), None)
    if p is None:
        raise DomainError("Participante no encontrado", 404)

    per_tournament = defaultdict(int)
    for e in entries:
        per_tournament[e.tournament_id] += 1

    history: list[schemas.ParticipantHistoryItem] = []
    mine = [m for m in resolved if participant_id in (m.player1_id, m.player2_id)]
    mine.sort(key=lambda m: (m.played_at is None, m.played_at), reverse=True)
    for m in mine:
        t = tournaments[m.tournament_id]
        is_p1 = m.player1_id == participant_id
        opponent = m.player2 if is_p1 else m.player1
        result = "bye" if m.is_bye else ("victoria" if m.winner_id == participant_id else "derrota")
        history.append(schemas.ParticipantHistoryItem(
            tournament_id=t.id, tournament_name=t.name,
            round_name=round_name(m.round_number, rounds_total(per_tournament[t.id])),
            opponent=_mini(opponent), result=result, minigame=m.minigame,
            score_own=m.score1 if is_p1 else m.score2,
            score_opponent=m.score2 if is_p1 else m.score1,
            played_at=m.played_at,
        ))
    base = _stats_for(p, resolved, tournaments, entries)
    return schemas.ParticipantStatsDetail(**base.model_dump(), history=history)
