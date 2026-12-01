"""Genera el script SQL de las tablas (Supabase / PostgreSQL) a partir de los modelos.

    python export_schema.py

Escribe ../database/schema_supabase.sql
"""
import os
from pathlib import Path

os.environ.setdefault("DATABASE_URL", "sqlite://")

from sqlalchemy.dialects import postgresql  # noqa: E402
from sqlalchemy.schema import CreateIndex, CreateTable  # noqa: E402

from app import models  # noqa: E402,F401
from app.database import Base  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "database"
OUT.mkdir(exist_ok=True)

lines = [
    "-- TK3 - KO Cozy · esquema para Supabase (PostgreSQL)",
    "-- Opcional: la API crea estas tablas sola al arrancar. Puedes pegarlo en Supabase > SQL Editor.",
    "",
]
dialect = postgresql.dialect()
for table in Base.metadata.sorted_tables:
    lines.append(str(CreateTable(table).compile(dialect=dialect)).strip() + ";\n")
    for idx in sorted(table.indexes, key=lambda i: i.name or ""):
        lines.append(str(CreateIndex(idx).compile(dialect=dialect)).strip() + ";")
    lines.append("")
(OUT / "schema_supabase.sql").write_text("\n".join(lines), encoding="utf-8")
print("Esquema generado en", OUT)
