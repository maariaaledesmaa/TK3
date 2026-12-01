import os
import tempfile

# La base de pruebas es un SQLite temporal: nunca toca Supabase.
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        r = c.post("/api/auth/register", json={"username": "admin", "password": "secreto1"})
        c.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
        yield c


@pytest.fixture()
def make_participants(client):
    def _make(n: int, prefix: str = "P") -> list[int]:
        ids = []
        for i in range(n):
            r = client.post("/api/participants", json={"nick": f"{prefix}{i + 1}", "logo": "gato"})
            assert r.status_code == 201, r.text
            ids.append(r.json()["id"])
        return ids
    return _make


def play_all(client, tournament_id: int) -> dict:
    """Resuelve todos los combates pendientes (gana siempre el jugador 1) hasta el final."""
    while True:
        t = client.get(f"/api/tournaments/{tournament_id}").json()
        pending = [m for r in t["rounds"] for m in r["matches"] if m["status"] == "pendiente"]
        if not pending:
            return t
        for m in pending:
            r = client.post(
                f"/api/tournaments/{tournament_id}/matches/{m['id']}/result",
                json={"winner_id": m["player1"]["id"]},
            )
            assert r.status_code == 200, r.text
