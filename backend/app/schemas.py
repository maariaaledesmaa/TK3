"""Esquemas Pydantic: lo que entra y sale de la API (JSON) y su validación."""
import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from . import config

_NICK_RE = re.compile(r"^[\w\- ]{2,24}$", re.UNICODE)
_USER_RE = re.compile(r"^[A-Za-z0-9_.\-]{3,30}$")


def _check_logo(v: str) -> str:
    if v not in config.AVATARS:
        raise ValueError(f"Logo no válido. Opciones: {', '.join(config.AVATARS)}")
    return v


def _check_nick(v: str) -> str:
    v = " ".join(v.split())
    if not _NICK_RE.match(v):
        raise ValueError("El nick debe tener 2-24 caracteres (letras, números, espacios, _ o -)")
    return v


# ----------------------------------------------------------------- Auth / perfil
class RegisterIn(BaseModel):
    username: str
    password: str = Field(min_length=6, max_length=100)
    display_name: str | None = Field(default=None, max_length=60)
    avatar: str = "taza"

    @field_validator("username")
    @classmethod
    def _u(cls, v: str) -> str:
        v = v.strip()
        if not _USER_RE.match(v):
            raise ValueError("El usuario debe tener 3-30 caracteres (letras, números, . _ -)")
        return v

    _a = field_validator("avatar")(_check_logo)


class LoginIn(BaseModel):
    username: str
    password: str


class ProfileUpdate(BaseModel):
    username: str | None = None
    display_name: str | None = Field(default=None, min_length=1, max_length=60)
    bio: str | None = Field(default=None, max_length=280)
    avatar: str | None = None

    @field_validator("username")
    @classmethod
    def _u(cls, v):
        if v is None:
            return v
        v = v.strip()
        if not _USER_RE.match(v):
            raise ValueError("El usuario debe tener 3-30 caracteres (letras, números, . _ -)")
        return v

    @field_validator("avatar")
    @classmethod
    def _a(cls, v):
        return v if v is None else _check_logo(v)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    display_name: str
    bio: str
    avatar: str
    participant_id: int | None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ----------------------------------------------------------------- Participantes
class ParticipantCreate(BaseModel):
    nick: str
    logo: str = "taza"
    active: bool = True

    _n = field_validator("nick")(_check_nick)
    _l = field_validator("logo")(_check_logo)


class ParticipantUpdate(BaseModel):
    nick: str | None = None
    logo: str | None = None
    active: bool | None = None

    @field_validator("nick")
    @classmethod
    def _n(cls, v):
        return v if v is None else _check_nick(v)

    @field_validator("logo")
    @classmethod
    def _l(cls, v):
        return v if v is None else _check_logo(v)


class ParticipantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nick: str
    logo: str
    active: bool
    created_at: datetime


class ParticipantMini(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nick: str
    logo: str
    active: bool


# ----------------------------------------------------------------- Torneos
class TournamentCreate(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    participant_ids: list[int]

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("El nombre debe tener al menos 3 caracteres")
        return v


class TournamentUpdate(BaseModel):
    name: str = Field(min_length=3, max_length=80)


class EntriesUpdate(BaseModel):
    participant_ids: list[int]


class MatchOut(BaseModel):
    id: int
    round_number: int
    position: int
    player1: ParticipantMini | None
    player2: ParticipantMini | None
    winner: ParticipantMini | None
    status: str
    is_bye: bool
    minigame: str | None
    score1: int | None
    score2: int | None
    played_at: datetime | None


class RoundOut(BaseModel):
    number: int
    name: str
    matches: list[MatchOut]
    completed: bool


class Podium(BaseModel):
    first: ParticipantMini | None
    second: ParticipantMini | None
    third: list[ParticipantMini]


class TournamentOut(BaseModel):
    id: int
    name: str
    status: str
    participant_count: int
    rounds_total: int
    bracket_size: int
    champion: ParticipantMini | None
    created_at: datetime
    finished_at: datetime | None


class TournamentDetail(TournamentOut):
    participants: list[ParticipantMini]
    rounds: list[RoundOut]
    podium: Podium | None


class ResultIn(BaseModel):
    winner_id: int
    minigame: str | None = None
    score1: int | None = Field(default=None, ge=0, le=100000)
    score2: int | None = Field(default=None, ge=0, le=100000)

    @field_validator("minigame")
    @classmethod
    def _m(cls, v):
        if v is not None and v not in config.MINIGAMES:
            raise ValueError(f"Minijuego no válido. Opciones: {', '.join(config.MINIGAMES)}")
        return v


# ----------------------------------------------------------------- Historial / estadísticas
class HistoryItem(BaseModel):
    match_id: int
    round_number: int
    round_name: str
    player1: ParticipantMini | None
    player2: ParticipantMini | None
    winner: ParticipantMini | None
    is_bye: bool
    minigame: str | None
    score1: int | None
    score2: int | None
    played_at: datetime | None


class ParticipantStats(BaseModel):
    participant: ParticipantMini
    wins: int
    losses: int
    byes: int
    played: int
    win_rate: float
    tournaments_played: int
    tournaments_won: int


class ParticipantHistoryItem(BaseModel):
    tournament_id: int
    tournament_name: str
    round_name: str
    opponent: ParticipantMini | None
    result: str  # victoria | derrota | bye
    minigame: str | None
    score_own: int | None
    score_opponent: int | None
    played_at: datetime | None


class ParticipantStatsDetail(ParticipantStats):
    history: list[ParticipantHistoryItem]
