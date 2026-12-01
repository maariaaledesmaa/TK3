"""Reglas del torneo KO (eliminación directa). Toda la lógica vive aquí, en el backend.

Ciclo de vida:
    preparacion --generar cuadro--> en_curso --último combate resuelto--> finalizado

Cuadro:
    * Con n participantes el cuadro tiene tamaño = siguiente potencia de 2 >= n.
    * Los huecos sobrantes (tamaño - n) se cubren con pases BYE en la primera ronda.
      Como tamaño/2 < n, nunca coinciden dos BYE en el mismo combate.
    * Las rondas siguientes se crean solas cuando la ronda actual está completa.
"""
import random

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..errors import DomainError
from ..models import EN_CURSO, FINALIZADO, PENDIENTE, PREPARACION, RESUELTO, Match, Participant, Tournament, TournamentEntry


# ------------------------------------------------------------------ utilidades de cuadro
def bracket_size(n: int) -> int:
    return 1 << (n - 1).bit_length() if n >= 2 else 0


def rounds_total(n: int) -> int:
    return (n - 1).bit_length() if n >= 2 else 0


def round_name(number: int, total: int) -> str:
    remaining = total - number
    return {0: "Final", 1: "Semifinales", 2: "Cuartos de final", 3: "Octavos de final"}.get(
        remaining, f"Ronda {number}"
    )


def _spread_positions(slots: int) -> list[int]:
    """Orden de posiciones con inversión de bits: reparte los BYE por todo el cuadro."""
    width = slots.bit_length() - 1
    if width == 0:
        return [0]
    return [int(format(i, f"0{width}b")[::-1], 2) for i in range(slots)]


def _mini(p: Participant | None) -> schemas.ParticipantMini | None:
    return schemas.ParticipantMini.model_validate(p) if p else None


# ------------------------------------------------------------------ consultas
def get_tournament(db: Session, tournament_id: int) -> Tournament:
    t = db.get(Tournament, tournament_id)
    if t is None:
        raise DomainError("Torneo no encontrado", 404)
    return t


def _entries(db: Session, t: Tournament) -> list[TournamentEntry]:
    return list(
        db.scalars(
            select(TournamentEntry)
            .where(TournamentEntry.tournament_id == t.id)
            .order_by(TournamentEntry.id)
            .execution_options(populate_existing=True)
        )
    )


def _matches(db: Session, t: Tournament) -> list[Match]:
    return list(
        db.scalars(
            select(Match)
            .where(Match.tournament_id == t.id)
            .order_by(Match.round_number, Match.position)
            .execution_options(populate_existing=True)
        )
    )


def _entry_count(db: Session, t: Tournament) -> int:
    return db.scalar(
        select(func.count()).select_from(TournamentEntry).where(TournamentEntry.tournament_id == t.id)
    ) or 0


# ------------------------------------------------------------------ validaciones
def _load_participants(db: Session, ids: list[int]) -> list[Participant]:
    if len(set(ids)) != len(ids):
        raise DomainError("No se puede repetir un participante en el torneo", 422)
    if len(ids) < 2:
        raise DomainError("Un torneo necesita al menos 2 participantes", 422)
    found = {p.id: p for p in db.scalars(select(Participant).where(Participant.id.in_(ids)))}
    missing = [i for i in ids if i not in found]
    if missing:
        raise DomainError(f"Participantes inexistentes: {missing}", 422)
    inactive = [found[i].nick for i in ids if not found[i].active]
    if inactive:
        raise DomainError(
            "Solo pueden participar participantes activos. Inactivos: " + ", ".join(inactive), 422
        )
    return [found[i] for i in ids]


def _ensure_editable(t: Tournament) -> None:
    if t.status == FINALIZADO:
        raise DomainError("Torneo finalizado: no admite más cambios", 409)


# ------------------------------------------------------------------ operaciones
def create_tournament(db: Session, user: models.User, name: str, ids: list[int]) -> Tournament:
    participants = _load_participants(db, ids)
    t = Tournament(name=name, status=PREPARACION, created_by=user.id)
    db.add(t)
    db.flush()
    for p in participants:
        db.add(TournamentEntry(tournament_id=t.id, participant_id=p.id))
    db.commit()
    return t


def rename_tournament(db: Session, t: Tournament, name: str) -> Tournament:
    _ensure_editable(t)
    t.name = " ".join(name.split())
    db.commit()
    return t


def set_entries(db: Session, t: Tournament, ids: list[int]) -> Tournament:
    _ensure_editable(t)
    if t.status != PREPARACION:
        raise DomainError("Con el cuadro generado ya no se pueden cambiar los participantes", 409)
    participants = _load_participants(db, ids)
    for e in _entries(db, t):
        db.delete(e)
    db.flush()
    for p in participants:
        db.add(TournamentEntry(tournament_id=t.id, participant_id=p.id))
    db.commit()
    return t


def generate_bracket(db: Session, t: Tournament) -> Tournament:
    _ensure_editable(t)
    if t.status == EN_CURSO or _matches(db, t):
        raise DomainError("El cuadro de este torneo ya está generado", 409)

    ids = [e.participant_id for e in _entries(db, t)]
    _load_participants(db, ids)  # vuelve a comprobar: mínimo 2 y todos activos
    random.shuffle(ids)

    size = bracket_size(len(ids))
    slots = size // 2
    byes = size - len(ids)
    bye_positions = set(_spread_positions(slots)[:byes])
    now = models.utcnow()
    it = iter(ids)

    for pos in range(slots):
        if pos in bye_positions:
            p1 = next(it)
            db.add(Match(
                tournament_id=t.id, round_number=1, position=pos, player1_id=p1, player2_id=None,
                winner_id=p1, status=RESUELTO, is_bye=True, played_at=now,
            ))
        else:
            db.add(Match(
                tournament_id=t.id, round_number=1, position=pos,
                player1_id=next(it), player2_id=next(it), status=PENDIENTE,
            ))

    t.status = EN_CURSO
    db.flush()
    _advance_if_round_complete(db, t)
    _commit(db)
    return t


def register_result(db: Session, t: Tournament, match_id: int, data: schemas.ResultIn) -> Tournament:
    if t.status == FINALIZADO:
        raise DomainError("Torneo finalizado: no admite más cambios", 409)
    if t.status != EN_CURSO:
        raise DomainError("Genera el cuadro antes de registrar resultados", 409)

    m = db.get(Match, match_id)
    if m is None or m.tournament_id != t.id:
        raise DomainError("Combate no encontrado en este torneo", 404)
    if m.is_bye:
        raise DomainError("Un pase BYE no se juega: avanza automáticamente", 409)
    if m.status == RESUELTO:
        raise DomainError("Este combate ya tiene resultado", 409)
    if m.player1_id is None or m.player2_id is None:
        raise DomainError("El combate aún no tiene dos participantes", 409)
    if data.winner_id not in (m.player1_id, m.player2_id):
        raise DomainError("El ganador debe ser uno de los dos participantes del combate", 422)

    if data.minigame and data.score1 is not None and data.score2 is not None:
        if data.score1 == data.score2:
            raise DomainError("Empate en el minijuego: hay que repetir el duelo", 422)
        expected = m.player1_id if data.score1 > data.score2 else m.player2_id
        if data.winner_id != expected:
            raise DomainError("El ganador no coincide con las puntuaciones del minijuego", 422)

    m.winner_id = data.winner_id
    m.status = RESUELTO
    m.minigame = data.minigame
    m.score1 = data.score1
    m.score2 = data.score2
    m.played_at = models.utcnow()
    db.flush()
    _advance_if_round_complete(db, t)
    _commit(db)
    return t


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DomainError("Conflicto al guardar (petición duplicada). Recarga e inténtalo de nuevo", 409)


def _advance_if_round_complete(db: Session, t: Tournament) -> None:
    """Solo avanza cuando TODA la ronda actual está resuelta y la siguiente no existe."""
    matches = _matches(db, t)
    if not matches:
        return
    last = max(m.round_number for m in matches)
    current = [m for m in matches if m.round_number == last]
    if any(m.status != RESUELTO for m in current):
        return

    total = rounds_total(_entry_count(db, t))
    if last >= total:
        t.status = FINALIZADO
        t.champion_id = current[0].winner_id
        t.finished_at = models.utcnow()
        return

    current.sort(key=lambda m: m.position)
    for k in range(0, len(current), 2):
        db.add(Match(
            tournament_id=t.id, round_number=last + 1, position=k // 2,
            player1_id=current[k].winner_id, player2_id=current[k + 1].winner_id, status=PENDIENTE,
        ))
    db.flush()


# ------------------------------------------------------------------ salida (DTOs)
def match_out(m: Match) -> schemas.MatchOut:
    return schemas.MatchOut(
        id=m.id, round_number=m.round_number, position=m.position,
        player1=_mini(m.player1), player2=_mini(m.player2), winner=_mini(m.winner),
        status=m.status, is_bye=m.is_bye, minigame=m.minigame,
        score1=m.score1, score2=m.score2, played_at=m.played_at,
    )


def tournament_out(db: Session, t: Tournament) -> schemas.TournamentOut:
    n = _entry_count(db, t)
    champion = db.get(Participant, t.champion_id) if t.champion_id else None
    return schemas.TournamentOut(
        id=t.id, name=t.name, status=t.status, participant_count=n,
        rounds_total=rounds_total(n), bracket_size=bracket_size(n),
        champion=_mini(champion), created_at=t.created_at, finished_at=t.finished_at,
    )


def _podium(t: Tournament, matches: list[Match]) -> schemas.Podium | None:
    if t.status != FINALIZADO or not matches:
        return None
    total = max(m.round_number for m in matches)

    def loser(m: Match) -> Participant | None:
        if m.is_bye or m.winner_id is None:
            return None
        return m.player2 if m.winner_id == m.player1_id else m.player1

    final = next(m for m in matches if m.round_number == total)
    third = [loser(m) for m in matches if total >= 2 and m.round_number == total - 1]
    return schemas.Podium(
        first=_mini(final.winner), second=_mini(loser(final)),
        third=[_mini(p) for p in third if p],
    )


def tournament_detail(db: Session, t: Tournament) -> schemas.TournamentDetail:
    base = tournament_out(db, t)
    matches = _matches(db, t)
    entries = _entries(db, t)
    total = base.rounds_total
    rounds: list[schemas.RoundOut] = []
    for number in sorted({m.round_number for m in matches}):
        ms = [m for m in matches if m.round_number == number]
        rounds.append(schemas.RoundOut(
            number=number, name=round_name(number, total),
            matches=[match_out(m) for m in ms],
            completed=all(m.status == RESUELTO for m in ms),
        ))
    return schemas.TournamentDetail(
        **base.model_dump(),
        participants=[_mini(e.participant) for e in entries],
        rounds=rounds,
        podium=_podium(t, matches),
    )


def tournament_history(db: Session, t: Tournament) -> list[schemas.HistoryItem]:
    total = rounds_total(_entry_count(db, t))
    resolved = [m for m in _matches(db, t) if m.status == RESUELTO]
    resolved.sort(key=lambda m: (m.played_at or models.utcnow(), m.round_number, m.position))
    return [
        schemas.HistoryItem(
            match_id=m.id, round_number=m.round_number, round_name=round_name(m.round_number, total),
            player1=_mini(m.player1), player2=_mini(m.player2), winner=_mini(m.winner),
            is_bye=m.is_bye, minigame=m.minigame, score1=m.score1, score2=m.score2, played_at=m.played_at,
        )
        for m in resolved
    ]
