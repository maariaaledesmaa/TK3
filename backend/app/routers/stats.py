"""Informes: victorias/derrotas por participante e historial personal."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas
from ..database import get_db
from ..deps import current_user
from ..services import stats as svc

router = APIRouter(prefix="/stats", tags=["estadísticas"], dependencies=[Depends(current_user)])


@router.get("/participants", response_model=list[schemas.ParticipantStats])
def participants_stats(db: Session = Depends(get_db)):
    return svc.all_participant_stats(db)


@router.get("/participants/{participant_id}", response_model=schemas.ParticipantStatsDetail)
def participant_detail(participant_id: int, db: Session = Depends(get_db)):
    return svc.participant_stats_detail(db, participant_id)
