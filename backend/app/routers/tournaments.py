"""Torneos: crear, consultar, generar cuadro, registrar resultados e historial."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..deps import current_user
from ..services import tournaments as svc

router = APIRouter(prefix="/tournaments", tags=["torneos"])


@router.get("", response_model=list[schemas.TournamentOut])
def list_tournaments(db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    rows = db.scalars(select(models.Tournament).order_by(models.Tournament.created_at.desc(), models.Tournament.id.desc()))
    return [svc.tournament_out(db, t) for t in rows]


@router.post("", response_model=schemas.TournamentDetail, status_code=201)
def create_tournament(data: schemas.TournamentCreate, db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    t = svc.create_tournament(db, user, data.name, data.participant_ids)
    return svc.tournament_detail(db, t)


@router.get("/{tournament_id}", response_model=schemas.TournamentDetail)
def get_tournament(tournament_id: int, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    return svc.tournament_detail(db, svc.get_tournament(db, tournament_id))


@router.patch("/{tournament_id}", response_model=schemas.TournamentDetail)
def rename_tournament(tournament_id: int, data: schemas.TournamentUpdate, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    t = svc.rename_tournament(db, svc.get_tournament(db, tournament_id), data.name)
    return svc.tournament_detail(db, t)


@router.put("/{tournament_id}/participants", response_model=schemas.TournamentDetail)
def set_participants(tournament_id: int, data: schemas.EntriesUpdate, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    t = svc.set_entries(db, svc.get_tournament(db, tournament_id), data.participant_ids)
    return svc.tournament_detail(db, t)


@router.post("/{tournament_id}/bracket", response_model=schemas.TournamentDetail)
def generate_bracket(tournament_id: int, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    t = svc.generate_bracket(db, svc.get_tournament(db, tournament_id))
    return svc.tournament_detail(db, t)


@router.post("/{tournament_id}/matches/{match_id}/result", response_model=schemas.TournamentDetail)
def register_result(tournament_id: int, match_id: int, data: schemas.ResultIn, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    t = svc.register_result(db, svc.get_tournament(db, tournament_id), match_id, data)
    return svc.tournament_detail(db, t)


@router.get("/{tournament_id}/history", response_model=list[schemas.HistoryItem])
def history(tournament_id: int, db: Session = Depends(get_db), _: models.User = Depends(current_user)):
    return svc.tournament_history(db, svc.get_tournament(db, tournament_id))
