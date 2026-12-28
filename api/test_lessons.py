"""Lesson-only fixtures with no live accounts."""

import time
import uuid
import pytest
from fastapi.testclient import TestClient
from main import app
from store import Session, Learning, Practice, Assignment, Job
from test_bank import client, grade_row
from lessons import GUIDES, guide
import bank, problem


@pytest.mark.parametrize("slug", sorted(GUIDES))
def test_unlock(client, slug):
    wid = client.post("sessions").json()["id"]
    route = f"sessions/{wid}/hints?slug={slug}&guided=true&level="
    start = "sessions?slug=" + slug
    if slug.endswith("07"):
        assert client.post(start).status_code == 404
        assert client.post(route + "1").status_code == 404
        client.put("me/consent", json={"enabled": True}).raise_for_status()
        with Session.begin() as s:
            now = time.time()
            s.get(Learning, wid).since = now - 10
            grade_row(s, wid, bank.META[slug]["pre"].lower(), now - 1)
            a = s.get(Assignment, (wid, "delayed", slug))
            assert a.due - a.instructed == 7 * 86400
        assert client.post(route + "1").status_code == 404
        with Session.begin() as s:
            a = s.get(Assignment, (wid, "delayed", slug))
            a.due -= 8 * 86400
            a.instructed -= 8 * 86400
    initial = client.post(start).json()
    assert initial["guided"] and initial["lesson"] is None
    assert client.post(route + "3").json() == {"hints": [], "lesson": None}
    assert "lesson" not in client.get("problems/" + slug).json()
    stranger = TestClient(app, headers={"x-practice": "1"})
    stranger.post("/api/v1/sessions")
    assert stranger.post("/api/v1/" + route + "1").status_code == 404
    assert client.post(route + "1&number=999").status_code == 409
    client.put(
        f"sessions/{wid}/draft?slug={slug}",
        json={"source": "// local draft", "revision": 0},
    ).raise_for_status()
    for level in (1, 2, 3):
        result = client.post(route + str(level)).json()
        assert client.post(route + str(level)).json() == result
        assert len(result["hints"]) == level
        assert ("cases" in result["lesson"]) == (level >= 2)
        assert ("code" in result["lesson"]) == (level == 3)
        reopened = client.post(start).json()
        assert (
            reopened["lesson"] == result["lesson"]
            and reopened["source"] == "// local draft"
        )
        with Session() as s:
            p = s.get(Practice, (wid, slug))
            assert p.hints == level and len(p.reveals) == level
    assert not client.post("sessions?slug=a01").json()["guided"]


def test_lesson_vectors():
    for s in GUIDES:
        d = guide(s, 3)
        assert 0 <= d["correct"] < len(d["choices"]) == 3
        for e in d["cases"]:
            frames = e["frames"]
            if d["kind"] == "graph":
                raw = [6, len(e["edges"]), e["start"]]
                if e["target"] is not None:
                    raw.append(e["target"])
                raw.extend(v for edge in e["edges"] for v in edge)
                for f in frames:
                    assert len(set(f["visited"])) == len(f["visited"])
                    assert set(f["queue"]) <= set(f["visited"])
                seen = frames[-1]["visited"]
                expected = (
                    str(len(seen))
                    if s == "g07"
                    else ("YES" if e["target"] in seen else "NO")
                )
            elif d["kind"] == "search":
                a = e["values"]
                raw = [len(a), e["target"], *a]
                expected = str(frames[-1]["mid"])
                for f, g in zip(frames, frames[1:]):
                    assert 0 <= f["lo"] <= f["mid"] < f["hi"] <= len(a)
                    assert g["hi"] - g["lo"] < f["hi"] - f["lo"]
            else:
                raw = [len(e["values"]), *e["values"]]
                expected = str(frames[-1]["best"][-1])
            text = " ".join(map(str, raw))
            assert text not in {
                " ".join(v.split()) for v, t in problem.private_cases(s)
            }
            bank.validate_input(s.upper(), text)
            assert str(bank.reference(s.upper(), text)) == expected


def test_assistance_snapshot(client):
    wid = client.post("sessions?slug=d03").json()["id"]

    def submit():
        return client.post(
            "submissions",
            json=dict(session_id=wid, kind="submit", slug="d03", source="int main(){}"),
            headers={"Idempotency-Key": str(uuid.uuid4())},
        ).json()["id"]

    old = submit()
    client.post(f"sessions/{wid}/hints?slug=d03&level=1&guided=true").raise_for_status()
    with Session.begin() as s:
        j = s.get(Job, old)
        assert j.hints == 0
        j.status = "completed"
        j.result = {"verdict": "accepted"}
    new = submit()
    with Session() as s:
        assert s.get(Job, new).hints == 1
