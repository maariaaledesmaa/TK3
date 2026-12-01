"""Modelos (tablas) de la base de datos.

users            -> cuentas de acceso y perfil
participants     -> quienes compiten (nick, logo, activo/inactivo). Nunca se borran.
tournaments      -> torneos KO y su estado (preparacion / en_curso / finalizado)
tournament_entries -> participantes inscritos en cada torneo
matches          -> enfrentamientos de cada ronda, con resultado
"""
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

# Estados del torneo
PREPARACION = "preparacion"
EN_CURSO = "en_curso"          # cuadro generado
FINALIZADO = "finalizado"

# Estados del combate
PENDIENTE = "pendiente"
RESUELTO = "resuelto"


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(60))
    bio: Mapped[str] = mapped_column(String(280), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    participant: Mapped["Participant | None"] = relationship(back_populates="user", uselist=False)


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(primary_key=True)
    nick: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    logo: Mapped[str] = mapped_column(String(24))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), unique=True, nullable=True)

    user: Mapped["User | None"] = relationship(back_populates="participant")


class Tournament(Base):
    __tablename__ = "tournaments"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(20), default=PREPARACION)
    champion_id: Mapped[int | None] = mapped_column(ForeignKey("participants.id"), nullable=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    champion: Mapped["Participant | None"] = relationship(foreign_keys=[champion_id])
    entries: Mapped[list["TournamentEntry"]] = relationship(
        back_populates="tournament", cascade="all, delete-orphan", order_by="TournamentEntry.id"
    )
    matches: Mapped[list["Match"]] = relationship(
        back_populates="tournament", cascade="all, delete-orphan",
        order_by="Match.round_number, Match.position",
    )


class TournamentEntry(Base):
    __tablename__ = "tournament_entries"
    __table_args__ = (UniqueConstraint("tournament_id", "participant_id", name="uq_entry"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id"), index=True)
    participant_id: Mapped[int] = mapped_column(ForeignKey("participants.id"))

    tournament: Mapped["Tournament"] = relationship(back_populates="entries")
    participant: Mapped["Participant"] = relationship()


class Match(Base):
    __tablename__ = "matches"
    # Evita duplicar rondas/enfrentamientos aunque llegue la misma petición dos veces.
    __table_args__ = (UniqueConstraint("tournament_id", "round_number", "position", name="uq_match_slot"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id"), index=True)
    round_number: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer)
    player1_id: Mapped[int | None] = mapped_column(ForeignKey("participants.id"), nullable=True)
    player2_id: Mapped[int | None] = mapped_column(ForeignKey("participants.id"), nullable=True)
    winner_id: Mapped[int | None] = mapped_column(ForeignKey("participants.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(12), default=PENDIENTE)
    is_bye: Mapped[bool] = mapped_column(Boolean, default=False)
    minigame: Mapped[str | None] = mapped_column(String(30), nullable=True)
    score1: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score2: Mapped[int | None] = mapped_column(Integer, nullable=True)
    played_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    tournament: Mapped["Tournament"] = relationship(back_populates="matches")
    player1: Mapped["Participant | None"] = relationship(foreign_keys=[player1_id])
    player2: Mapped["Participant | None"] = relationship(foreign_keys=[player2_id])
    winner: Mapped["Participant | None"] = relationship(foreign_keys=[winner_id])
