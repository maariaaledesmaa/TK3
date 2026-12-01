"""Registro, login y perfil. Cada usuario tiene un participante vinculado (nick = usuario)."""
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas, security
from ..database import get_db
from ..deps import current_user
from ..errors import DomainError

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(user: models.User) -> schemas.UserOut:
    p = user.participant
    return schemas.UserOut(
        id=user.id, username=user.username, display_name=user.display_name, bio=user.bio,
        avatar=p.logo if p else "taza", participant_id=p.id if p else None,
    )


def _nick_taken(db: Session, nick: str, exclude_participant_id: int | None = None) -> bool:
    q = select(models.Participant.id).where(func.lower(models.Participant.nick) == nick.lower())
    if exclude_participant_id:
        q = q.where(models.Participant.id != exclude_participant_id)
    return db.scalar(q) is not None


@router.post("/register", response_model=schemas.TokenOut, status_code=201)
def register(data: schemas.RegisterIn, db: Session = Depends(get_db)):
    exists = db.scalar(select(models.User.id).where(func.lower(models.User.username) == data.username.lower()))
    if exists or _nick_taken(db, data.username):
        raise DomainError("Ese nombre de usuario ya está en uso", 409)
    user = models.User(
        username=data.username, password_hash=security.hash_password(data.password),
        display_name=data.display_name or data.username,
    )
    db.add(user)
    db.flush()
    db.add(models.Participant(nick=data.username, logo=data.avatar, active=True, user_id=user.id))
    db.commit()
    db.refresh(user)
    return schemas.TokenOut(access_token=security.create_token(user.id), user=_user_out(user))


@router.post("/login", response_model=schemas.TokenOut)
def login(data: schemas.LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(models.User).where(func.lower(models.User.username) == data.username.strip().lower()))
    if user is None or not security.verify_password(data.password, user.password_hash):
        raise DomainError("Usuario o contraseña incorrectos", 401)
    return schemas.TokenOut(access_token=security.create_token(user.id), user=_user_out(user))


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(current_user)):
    return _user_out(user)


@router.patch("/me", response_model=schemas.UserOut)
def update_me(data: schemas.ProfileUpdate, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    p = user.participant
    if data.username and data.username.lower() != user.username.lower():
        taken = db.scalar(select(models.User.id).where(
            func.lower(models.User.username) == data.username.lower(), models.User.id != user.id))
        if taken or _nick_taken(db, data.username, p.id if p else None):
            raise DomainError("Ese nombre de usuario ya está en uso", 409)
    if data.username:
        user.username = data.username
        if p:
            p.nick = data.username  # el nick del participante sigue al usuario
    if data.display_name is not None:
        user.display_name = data.display_name.strip()
    if data.bio is not None:
        user.bio = data.bio.strip()
    if data.avatar and p:
        p.logo = data.avatar
    db.commit()
    return _user_out(user)
