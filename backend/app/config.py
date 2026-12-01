"""Configuración de la aplicación (se lee de variables de entorno / archivo .env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./tk3.db")
SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-secret-cambiala-en-produccion-0123456789")
TOKEN_HOURS: int = int(os.getenv("TOKEN_HOURS", "12"))
CORS_ORIGINS: list[str] = [
    o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:4200").split(",") if o.strip()
]

# Catálogos cerrados: el backend valida que el frontend solo envíe valores conocidos.
AVATARS: tuple[str, ...] = (
    "taza", "pastel", "gato", "planta", "ovillo", "libro",
    "girasol", "vela", "seta", "panda", "rana", "luna",
)
MINIGAMES: tuple[str, ...] = (
    "bandeja-merienda", "cerrojo-diario", "ovillo-enredado",
    "receta-express", "reflejos-invernadero",
    "campanillas-jardin", "pares-tazas", "cuentas-panaderia",
)
