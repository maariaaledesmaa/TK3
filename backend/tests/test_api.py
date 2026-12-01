"""Pruebas de las reglas del guion: participantes, cuadro KO, BYE, resultados, campeón e informes."""
import pytest

from .conftest import play_all


# ----------------------------------------------------------------------- Fase 1
def test_auth_required(client):
    anon = client.__class__(client.app)
    assert anon.get("/api/participants").status_code == 401


def test_participants_crud_and_state(client):
    r = client.post("/api/participants", json={"nick": "Luna", "logo": "luna"})
    assert r.status_code == 201
    pid = r.json()["id"]
    assert r.json()["active"] is True

    assert client.post("/api/participants", json={"nick": "luna", "logo": "gato"}).status_code == 409  # nick único
    assert client.post("/api/participants", json={"nick": "X", "logo": "gato"}).status_code == 422
    assert client.post("/api/participants", json={"nick": "Pepe", "logo": "nope"}).status_code == 422

    r = client.patch(f"/api/participants/{pid}", json={"nick": "Lunita", "logo": "seta"})
    assert r.json()["nick"] == "Lunita" and r.json()["logo"] == "seta"

    r = client.patch(f"/api/participants/{pid}", json={"active": False})
    assert r.json()["active"] is False
    assert [p["id"] for p in client.get("/api/participants?active=true").json()] != [pid]
    assert pid in [p["id"] for p in client.get("/api/participants").json()]  # sigue existiendo

    assert client.delete(f"/api/participants/{pid}").status_code == 405  # no hay borrado


def test_persistence_between_requests(client):
    client.post("/api/participants", json={"nick": "Pers", "logo": "taza"})
    nicks = [p["nick"] for p in client.get("/api/participants").json()]
    assert "Pers" in nicks


# ----------------------------------------------------------------------- Fase 2
def test_create_tournament_only_active_and_no_duplicates(client, make_participants):
    ids = make_participants(3)
    client.patch(f"/api/participants/{ids[2]}", json={"active": False})

    r = client.post("/api/tournaments", json={"name": "Copa", "participant_ids": ids})
    assert r.status_code == 422 and "activos" in r.json()["detail"]
    assert client.post("/api/tournaments", json={"name": "Copa", "participant_ids": [ids[0], ids[0]]}).status_code == 422
    assert client.post("/api/tournaments", json={"name": "Copa", "participant_ids": [ids[0]]}).status_code == 422

    r = client.post("/api/tournaments", json={"name": "Copa", "participant_ids": ids[:2]})
    assert r.status_code == 201
    assert r.json()["status"] == "preparacion" and r.json()["rounds"] == []


@pytest.mark.parametrize("n,rounds,byes", [(2, 1, 0), (3, 2, 1), (4, 2, 0), (5, 3, 3), (6, 3, 2), (7, 3, 1), (8, 3, 0), (9, 4, 7)])
def test_bracket_generation_with_byes(client, make_participants, n, rounds, byes):
    ids = make_participants(n)
    t = client.post("/api/tournaments", json={"name": f"KO {n}", "participant_ids": ids}).json()
    r = client.post(f"/api/tournaments/{t['id']}/bracket")
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "en_curso" and d["rounds_total"] == rounds

    first = d["rounds"][0]["matches"]
    assert len(first) == d["bracket_size"] // 2
    assert sum(m["is_bye"] for m in first) == byes
    seen = []
    for m in first:
        assert not (m["player1"] is None and m["player2"] is None)
        if m["is_bye"]:
            assert m["status"] == "resuelto" and m["winner"]["id"] == m["player1"]["id"] and m["player2"] is None
        seen += [p["id"] for p in (m["player1"], m["player2"]) if p]
    assert sorted(seen) == sorted(ids)  # todos, sin duplicar


def test_bracket_cannot_be_generated_twice(client, make_participants):
    ids = make_participants(4)
    t = client.post("/api/tournaments", json={"name": "Doble", "participant_ids": ids}).json()
    assert client.post(f"/api/tournaments/{t['id']}/bracket").status_code == 200
    assert client.post(f"/api/tournaments/{t['id']}/bracket").status_code == 409
    d = client.get(f"/api/tournaments/{t['id']}").json()
    assert len(d["rounds"]) == 1 and len(d["rounds"][0]["matches"]) == 2


def test_cannot_change_entries_after_bracket(client, make_participants):
    ids = make_participants(3)
    t = client.post("/api/tournaments", json={"name": "Edit", "participant_ids": ids[:2]}).json()
    assert client.put(f"/api/tournaments/{t['id']}/participants", json={"participant_ids": ids}).status_code == 200
    client.post(f"/api/tournaments/{t['id']}/bracket")
    assert client.put(f"/api/tournaments/{t['id']}/participants", json={"participant_ids": ids[:2]}).status_code == 409


# ----------------------------------------------------------------------- Fase 3
def test_results_validation(client, make_participants):
    ids = make_participants(4)
    outsider = make_participants(1, "Z")[0]
    t = client.post("/api/tournaments", json={"name": "Val", "participant_ids": ids}).json()
    tid = t["id"]

    # sin cuadro no se registran resultados
    assert client.post(f"/api/tournaments/{tid}/matches/1/result", json={"winner_id": ids[0]}).status_code == 409

    d = client.post(f"/api/tournaments/{tid}/bracket").json()
    m = d["rounds"][0]["matches"][0]
    url = f"/api/tournaments/{tid}/matches/{m['id']}/result"

    assert client.post(url, json={"winner_id": outsider}).status_code == 422  # ganador ajeno
    assert client.post(url, json={"winner_id": m["player1"]["id"], "minigame": "tetris"}).status_code == 422
    assert client.post(url, json={"winner_id": m["player1"]["id"], "minigame": "cerrojo-diario",
                                  "score1": 50, "score2": 50}).status_code == 422  # empate
    assert client.post(url, json={"winner_id": m["player1"]["id"], "minigame": "cerrojo-diario",
                                  "score1": 10, "score2": 90}).status_code == 422  # incoherente

    ok = client.post(url, json={"winner_id": m["player2"]["id"], "minigame": "cerrojo-diario", "score1": 10, "score2": 90})
    assert ok.status_code == 200
    assert client.post(url, json={"winner_id": m["player1"]["id"]}).status_code == 409  # ya resuelto
    # la siguiente ronda NO existe hasta completar la actual
    assert len(ok.json()["rounds"]) == 1


@pytest.mark.parametrize("n", [2, 3, 5, 8])
def test_full_tournament_until_champion_and_lock(client, make_participants, n):
    ids = make_participants(n)
    t = client.post("/api/tournaments", json={"name": f"Full {n}", "participant_ids": ids}).json()
    client.post(f"/api/tournaments/{t['id']}/bracket")
    d = play_all(client, t["id"])

    assert d["status"] == "finalizado"
    assert d["champion"] is not None and d["champion"]["id"] in ids
    assert d["podium"]["first"]["id"] == d["champion"]["id"] and d["podium"]["second"] is not None
    assert len(d["rounds"]) == d["rounds_total"]
    assert len(d["rounds"][-1]["matches"]) == 1 and d["rounds"][-1]["name"] == "Final"
    # rondas sin duplicar: tamaño del cuadro / 2^(r)
    for i, r in enumerate(d["rounds"]):
        assert len(r["matches"]) == d["bracket_size"] // 2 ** (i + 1)

    # bloqueo: torneo finalizado no admite cambios
    final = d["rounds"][-1]["matches"][0]
    assert client.post(f"/api/tournaments/{t['id']}/matches/{final['id']}/result", json={"winner_id": ids[0]}).status_code == 409
    assert client.patch(f"/api/tournaments/{t['id']}", json={"name": "Otro nombre"}).status_code == 409
    assert client.post(f"/api/tournaments/{t['id']}/bracket").status_code == 409


def test_pairings_follow_bracket_order(client, make_participants):
    ids = make_participants(8)
    t = client.post("/api/tournaments", json={"name": "Orden", "participant_ids": ids}).json()
    d = client.post(f"/api/tournaments/{t['id']}/bracket").json()
    for m in d["rounds"][0]["matches"]:
        client.post(f"/api/tournaments/{t['id']}/matches/{m['id']}/result", json={"winner_id": m["player2"]["id"]})
    d = client.get(f"/api/tournaments/{t['id']}").json()
    r1, r2 = d["rounds"][0]["matches"], d["rounds"][1]["matches"]
    for k, m in enumerate(r2):
        assert m["player1"]["id"] == r1[2 * k]["winner"]["id"]
        assert m["player2"]["id"] == r1[2 * k + 1]["winner"]["id"]


# ----------------------------------------------------------------------- Fase 4
def test_stats_history_and_deactivation_keeps_data(client, make_participants):
    ids = make_participants(4)
    t = client.post("/api/tournaments", json={"name": "Stats", "participant_ids": ids}).json()
    client.post(f"/api/tournaments/{t['id']}/bracket")
    d = play_all(client, t["id"])
    champion = d["champion"]["id"]

    stats = {s["participant"]["id"]: s for s in client.get("/api/stats/participants").json()}
    assert stats[champion]["wins"] == 2 and stats[champion]["losses"] == 0 and stats[champion]["tournaments_won"] == 1
    assert sum(s["wins"] for s in stats.values()) == sum(s["losses"] for s in stats.values()) == 3

    hist = client.get(f"/api/tournaments/{t['id']}/history").json()
    assert len(hist) == 3 and all(h["winner"] for h in hist)

    client.patch(f"/api/participants/{champion}", json={"active": False})
    again = client.get(f"/api/stats/participants/{champion}").json()
    assert again["wins"] == 2 and len(again["history"]) == 2 and again["participant"]["active"] is False


def test_bye_counted_separately_in_stats(client, make_participants):
    ids = make_participants(3)
    t = client.post("/api/tournaments", json={"name": "Bye", "participant_ids": ids}).json()
    client.post(f"/api/tournaments/{t['id']}/bracket")
    play_all(client, t["id"])
    stats = client.get("/api/stats/participants").json()
    assert sum(s["byes"] for s in stats) == 1
    assert sum(s["wins"] for s in stats) == 2  # el BYE no cuenta como victoria


def test_profile_update_syncs_participant(client):
    me = client.get("/api/auth/me").json()
    r = client.patch("/api/auth/me", json={"display_name": "Admin Cozy", "bio": "Hola", "avatar": "panda"})
    assert r.status_code == 200 and r.json()["avatar"] == "panda"
    p = client.get(f"/api/participants/{me['participant_id']}").json()
    assert p["logo"] == "panda"


def test_login_and_health(client):
    assert client.post("/api/auth/login", json={"username": "admin", "password": "mala"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "admin", "password": "secreto1"}).status_code == 200
    assert client.get("/api/health").json()["status"] == "ok"
