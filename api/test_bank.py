"""Fictional practice workspaces only. No pilot accounts or real submissions."""

from collections import Counter
from types import SimpleNamespace
import json, time
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from main import app
from store import Base, Session, Learning, Feedback, Job, Assignment
from problem import TASKS, NEW, ORIGINAL, check, private_cases, task_hints, starter
import bank, learning, pathways, worker


def test_manifest():
    assert len(bank.META) == 80
    assert Counter(m["difficulty"] for m in bank.META.values()) == {
        "Easy": 40,
        "Medium": 30,
        "Hard": 10,
    }
    assert len(NEW) == 77 and len(ORIGINAL) == 7
    signs = set()
    for topic in bank.TOPICS.values():
        items = [s for s, m in bank.META.items() if m["topic"] == topic]
        assert len(items) == 8
        assert Counter(TASKS[s][1] for s in items) == {
            "direct": 6,
            "transfer": 1,
            "delayed": 1,
        }
    for slug, m in bank.META.items():
        pre = m["pre"]
        if TASKS[slug][1] != "direct":
            parent = bank.META[pathways.code_slug(pre)]
            assert all(
                m[key] == parent[key] for key in ("topic", "skill", "difficulty")
            )
        seen = {slug}
        while pre != "-":
            s = pathways.code_slug(pre)
            assert s not in seen and TASKS[s][1] == "direct"
            seen.add(s)
            pre = bank.META[s]["pre"]
        assert len(task_hints(slug)) == 3 and "int main" in starter(slug)
        if slug in ORIGINAL:
            continue
        samples = TASKS[slug][-1]
        cases = [(v, t) for v, t, _ in samples] + private_cases(slug)
        assert 2 <= len(samples) < len(cases) <= 12 and len(
            set(v for v, t in cases)
        ) == len(cases)
        for raw, expected in cases:
            assert len(raw.encode()) <= 4096 and expected
            assert check(raw, expected, expected, slug) == "accepted"
            assert check(raw, expected, expected + " extra", slug) != "accepted"
            assert check(raw, expected, "x" * 65537, slug) == "output_limit"
            tag, bad = bank.wrong_variant(m["code"], raw)
            if tag and str(bad) != expected:
                assert check(raw, expected, str(bad), slug) == tag
                signs.add(tag)
            if expected in ("_", "EMPTY"):
                assert check(raw, expected, "", slug) == "empty_result"
                signs.add("empty_result")
    assert signs == set(bank.SIGNALS)
    with pytest.raises(ValueError):
        bank.tree("4 1 null null 2")


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Session.configure(bind=engine)
    Base.metadata.create_all(engine)
    return TestClient(
        app, headers={"x-practice": "1"}, base_url="http://testserver/api/v1/"
    )


def test_hidden_and_public(client):
    c = client
    w = c.post("sessions").json()["id"]
    catalogue = c.get("me/profile").json()["catalogue"]
    assert len([t for t in catalogue if t.get("code")]) == 60
    for slug in bank.META:
        if TASKS[slug][1] == "direct":
            assert c.post("sessions?slug=" + slug).status_code == 200
            p = c.get("problems/" + slug).json()
            assert set(p) == {"title", "description", "samples", "starter", "example"}
            assert all(set(s) == {"input", "expected"} for s in p["samples"])
            if slug in NEW:
                assert not set(x["input"] for x in p["samples"]) & {
                    v for v, _ in private_cases(slug)
                }
        else:
            assert c.get("problems/" + slug).status_code == 404
            assert c.post("sessions?slug=" + slug).status_code == 404
            assert c.post(f"sessions/{w}/hints?slug={slug}&level=1").status_code == 404
            assert (
                c.put(
                    f"sessions/{w}/draft?slug={slug}",
                    json=dict(source="test", revision=0),
                ).status_code
                == 404
            )


def grade_row(s, w, slug, when, tag=None):
    j = Job(
        workspace=w,
        version=slug + "-v1",
        mode="docker",
        created=when - 1,
        kind="submit",
        key=str(when),
        source="fixture",
        status="completed",
        hints=0,
        result={"verdict": "wrong_answer" if tag else "accepted"},
        tag=tag,
    )
    s.add(j)
    s.flush()
    f = Feedback(workspace=w, attempt=j.id, completed=when)
    s.add(f)
    s.flush()
    learning.drain(s, s.get(Learning, w))


def test_followup_access(client):
    c = client
    w = c.post("sessions").json()["id"]
    c.put("me/consent", json={"enabled": True})
    now = time.time()
    with Session.begin() as s:
        s.get(Learning, w).since = now - 10
        grade_row(s, w, "g04", now - 3, "count_nodes")
        grade_row(s, w, "g04", now - 2)
        grade_row(s, w, "b02", now - 1)
    profile = c.get("me/profile").json()
    assert len(profile["slots"]) == 2 and all(not x["slug"] for x in profile["slots"])
    assert "g08" not in json.dumps(profile) and "b07" not in json.dumps(profile)
    assert len(profile["groups"]) == 2
    assert all(
        len(g["tasks"]) == 1 and g["metrics"][0]["value"] is None
        for g in profile["groups"].values()
    )
    assert profile["report"]["tasks"] == [] and set(profile["path"]["solved"]) == {
        "g04",
        "b02",
    }
    assert c.post("sessions?slug=g08").status_code == 404
    with Session.begin() as s:
        for a in s.scalars(select(Assignment)):
            assert a.due - a.instructed == (7 if a.purpose == "delayed" else 1) * 86400
            a.due -= 2 * 86400
            a.instructed -= 2 * 86400
    assert c.post("sessions?slug=g08").status_code == 200
    assert c.post("sessions?slug=b07").status_code == 404
    other = TestClient(app, headers={"x-practice": "1"})
    assert other.post("/api/v1/sessions?slug=g08").status_code == 404
    c.put("me/consent", json={"enabled": False})
    assert c.get("me/profile").json()["enabled"] == False
    with Session() as s:
        assert not s.query(Assignment).count() and not s.query(Feedback).count()


def test_repeated_signal(client):
    w = client.post("sessions").json()["id"]
    client.put("me/consent", json={"enabled": True})
    with Session.begin() as s:
        t = time.time()
        s.get(Learning, w).since = t - 6
        for i, slug in enumerate(["b01", "b01", "b02"]):
            grade_row(s, w, slug, t - 4 + i, "suite2:last_match")
    info = client.get("me/profile").json()
    assert info["path"]["next"] == "b01"
    trace = info["trace"]
    assert (
        trace["tasks"] == ["b01", "b02"]
        and trace["status"] == "pending"
        and trace["lesson"] is None
    )
    url = f"diagnostics/{trace['id']}/responses"
    assert client.post(url, json={"choice": False}).status_code == 422
    assert client.post(url, json={"choice": 0}).json() == "failed"
    assert client.post(url, json={"choice": 1}).status_code == 409
    after = client.get("me/profile").json()
    assert "boundary" in after["trace"]["lesson"] and not after["slots"]


def test_grade_redaction(monkeypatch):
    import remote_judge

    monkeypatch.setattr(worker, "PILOT", True)

    def batch(j, cases, *args):
        return [
            (None, t if expected is not None else "PRIVATE OUTPUT")
            for a, t, expected in cases
        ]

    monkeypatch.setattr(remote_judge, "batch", batch)
    for slug in NEW:
        j = SimpleNamespace(version=slug + "-v1", mode="remote", kind="submit")
        result, tag = worker.grade(j)
        assert result[
            "verdict"
        ] == "wrong_answer" and "PRIVATE OUTPUT" not in json.dumps(result)
        assert len(result["rows"]) == 2
        j.kind = "run"
        assert worker.grade(j)[0]["verdict"] == "accepted"


@pytest.mark.parametrize(
    "code,raw",
    [
        ("G04", "4 1 0 4 0 1"),
        ("G01", "3 2 0 1 1 0"),
        ("T02", "4 1 null null 2"),
        ("L05", "0 0"),
        ("L05", "1 4 1"),
        ("Q06", "2 3 4 7"),
        ("B02", "3 2 3 2 1"),
        ("D05", "2 5 0 1"),
        ("K04", "{a}"),
        ("R05", "abcdefg"),
        ("A01", "0"),
    ],
)
def test_reject_invalid_content(code, raw):
    with pytest.raises(ValueError):
        bank.validate_input(code, raw)


def test_every_new_reservation(client):
    w = client.post("sessions").json()["id"]
    client.put("me/consent", json={"enabled": True})
    now = time.time()
    with Session.begin() as s:
        s.get(Learning, w).since = now - 100
        for i, slug in enumerate(NEW):
            if TASKS[slug][1] == "direct":
                grade_row(s, w, slug, now - 90 + i)
        assignments = list(s.scalars(select(Assignment)))
        expected = {slug for slug in NEW if TASKS[slug][1] != "direct"}
        assert {a.slug for a in assignments} == expected and len(expected) == 19
        assert not any(slot["slug"] for slot in pathways.slots(s, w, now))
        assert all(
            slot["slug"] is not None for slot in pathways.slots(s, w, now + 7 * 86400)
        )
        assert {
            slot["slug"] for slot in pathways.slots(s, w, now + 86400) if slot["slug"]
        } == {s for s in expected if TASKS[s][1] == "transfer"}


def test_suite_controls(monkeypatch):
    import diagnostics, remote_judge

    monkeypatch.setattr(worker, "PILOT", True)
    outputs = []

    def batch(job, cases, *args):
        assert len(cases) == len(outputs)
        return [(None, v) for v in outputs]

    monkeypatch.setattr(remote_judge, "batch", batch)
    hits = set()
    baseline = set()
    first_hits = 0
    valid = 0
    for slug in NEW:
        job = SimpleNamespace(version=slug + "-v1", mode="remote", kind="submit")
        cases = [(a, t) for a, t, _ in TASKS[slug][-1]] + private_cases(slug)
        for c in ("0", "1", "YES", "NO", "-1", "EMPTY", ""):
            outputs[:] = [c] * len(cases)
            first_hits += (
                next(
                    (
                        check(a, t, c, slug)
                        for a, t in cases
                        if check(a, t, c, slug) != "accepted"
                    ),
                    None,
                )
                in bank.SIGNALS
            )
            if any(check(a, t, c, slug) in bank.SIGNALS for a, t in cases):
                baseline.add(slug)
            assert worker.grade(job)[1] in ("mismatch", None)
        outputs.clear()
        for raw, expected in cases:
            tag, bad = bank.wrong_variant(bank.META[slug]["code"], raw)
            outputs.append(str(bad) if tag else expected)
        if outputs == [t for a, t in cases]:
            continue
        result, tag = worker.grade(job)
        assert result["verdict"] == "wrong_answer"
        if len(set(outputs)) > 1 and any(v == t for v, (a, t) in zip(outputs, cases)):
            assert diagnostics.confirmed(tag) in bank.SIGNALS, slug
            valid += 1
            hits.add(diagnostics.confirmed(tag))
        outputs[-1] = "unrelated incorrect output"
        assert worker.grade(job)[1] == "mismatch"
    assert set(diagnostics.QUESTIONS) - {"empty_result"} <= hits
    assert first_hits == 3 and valid == 29
    assert len(diagnostics.QUESTIONS) == 9
    print(
        "constant collisions including blank",
        len(baseline),
        "validated variants",
        valid,
    )


@pytest.mark.parametrize("choice,status", [(1, "correct"), (-1, "skipped")])
def test_diagnostic_evidence(client, choice, status):
    w = client.post("sessions").json()["id"]
    client.put("me/consent", json={"enabled": True}).raise_for_status()
    with Session.begin() as s:
        now = time.time()
        state = s.get(Learning, w)
        state.since = now - 20
        grade_row(s, w, "b02", now - 10, "last_match")
        grade_row(s, w, "b01", now - 9, "suite2:last_match")
        grade_row(s, w, "b01", now - 8, "suite2:last_match")
        assert not state.reviews
        grade_row(s, w, "b02", now - 7, "suite2:last_match")
        assert len(state.reviews) == 1
    trace = client.get("me/profile").json()["trace"]
    url = f"diagnostics/{trace['id']}/responses"
    other = TestClient(app, headers={"x-practice": "1"})
    other.post("/api/v1/sessions").raise_for_status()
    assert other.post("/api/v1/" + url, json={"choice": choice}).status_code == 404
    for i in range(2):
        assert client.post(url, json={"choice": choice}).json() == status
    assert client.get("me/profile").json()["slots"] == []
    client.put("me/consent", json={"enabled": False}).raise_for_status()
    assert client.post(url, json={"choice": choice}).status_code == 404
