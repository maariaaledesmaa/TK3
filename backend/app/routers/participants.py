"""Participantes: crear, consultar, editar y activar/desactivar. NO existe borrado."""
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..deps import current_user
from ..errors import DomainError

router = APIRouter(prefix="/participants", tags=["participantes"], dependencies=[Depends(current_user)])


def _nick_taken(db: Session, nick: str, exclude_id: int | None = None) -> bool:
    q = select(models.Participant.id).where(func.lower(models.Participant.nick) == nick.lower())
    if exclude_id:
        q = q.where(models.Participant.id != exclude_id)
    return db.scalar(q) is not None


@router.get("", response_model=list[schemas.ParticipantOut])
def list_participants(active: bool | None = None, db: Session = Depends(get_db)):
    q = select(models.Participant).order_by(models.Participant.nick)
    if active is not None:
        q = q.where(models.Participant.active == active)
    return list(db.scalars(q))


@router.post("", response_model=schemas.ParticipantOut, status_code=201)
def create_participant(data: schemas.ParticipantCreate, db: Session = Depends(get_db)):
    if _nick_taken(db, data.nick):
        raise DomainError("Ya existe un participante con ese nick", 409)
    p = models.Participant(nick=data.nick, logo=data.logo, active=data.active)
    db.add(p)
    db.commit()
    return p


@router.get("/{participant_id}", response_model=schemas.ParticipantOut)
def get_participant(participant_id: int, db: Session = Depends(get_db)):
    p = db.get(models.Participant, participant_id)
    if p is None:
        raise DomainError("Participante no encontrado", 404)
    return p


@router.patch("/{participant_id}", response_model=schemas.ParticipantOut)
def update_participant(participant_id: int, data: schemas.ParticipantUpdate, db: Session = Depends(get_db)):
    p = db.get(models.Participant, participant_id)
    if p is None:
        raise DomainError("Participante no encontrado", 404)
    if data.nick is not None and data.nick != p.nick:
        if p.user_id:  # el nick de un participante con cuenta es su nombre de usuario
            raise DomainError("El nick de un participante con cuenta se cambia desde su perfil", 409)
        if _nick_taken(db, data.nick, p.id):
            raise DomainError("Ya existe un participante con ese nick", 409)
        p.nick = data.nick
    if data.logo is not None:
        p.logo = data.logo
    if data.active is not None:
        p.active = data.active  # desactivar != borrar: historial y estadísticas se conservan
    db.commit()
    return p
