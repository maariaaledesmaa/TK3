"""TK3 – KO Cozy · API REST (FastAPI).

Arranque:  uvicorn app.main:app --reload --port 8000
Docs interactivas: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import config, models  # noqa: F401  (models se importa para registrar las tablas)
from .database import Base, engine
from .errors import DomainError
from .routers import auth, participants, stats, tournaments


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)  # crea las tablas si no existen
    yield


app = FastAPI(title="TK3 – KO Cozy API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_: Request, exc: DomainError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


for r in (auth.router, participants.router, tournaments.router, stats.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["sistema"])
def health():
    """Comprueba que la API responde y que la base de datos está accesible."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok", "database": engine.dialect.name}
