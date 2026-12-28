import time
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool
from class_admin import export_rows
from class_models import Member, Window
from cohort import issue, freeze
from main import app
from store import Base, Session, Job, Learning, Feedback

ROOT = "/api/v1/classes/"


def client():
    return TestClient(app, headers={"x-practice": "1"})


def invite(role, alias, group="lab"):
    with Session.begin() as s:
        return issue(s, group, alias, role, "dev" if role == "student" else None)


def staff(role, alias, group="lab"):
    c = client()
    code = invite(role, alias, group)
    assert c.post(ROOT + "login", json={"code": code}).is_success
    assert client().post(ROOT + "login", json={"code": code}).status_code == 403
    c.headers["x-class-session"] = c.get(ROOT + "desk").json()["csrf"]
    return c


def learner(alias, share=True, research=True):
    c = client()
    wid = c.post("/api/v1/sessions").json()["id"]
    c.put("/api/v1/me/consent", json={"enabled": True}).raise_for_status()
    c.post(ROOT + "join", json={"code": invite("student", alias)}).raise_for_status()
    c.put(
        ROOT + "choices", json=dict(share=share, research=research)
    ).raise_for_status()
    with Session.begin() as s:
        for slug in ["two-sum", "pair-difference"]:
            j = Job(
                workspace=wid,
                kind="submit",
                source="SECRET_STUDENT_CODE",
                version=slug + "-v1",
                result={"verdict": "wrong_answer"},
                tag="self_pair",
                mode="docker",
                key=slug,
                hints=0,
                status="completed",
            )
            s.add(j)
            s.flush()
            now = time.time()
            s.add(
                Feedback(
                    workspace=wid,
                    attempt=j.id,
                    completed=now,
                    status="fallback",
                    message="PRIVATE_MODEL_TIP",
                    rating="flagged",
                )
            )
            freeze(s, s.get(Learning, wid), now)
    return c


def test_class_isolation():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    old = Session.kw["bind"]
    Base.metadata.create_all(engine)
    Session.configure(bind=engine)
    try:
        check_access()
    finally:
        Session.configure(bind=old)
        engine.dispose()


def check_access():
    teacher = staff("instructor", "mentor")
    a, b = staff("reviewer", "a"), staff("reviewer", "b")
    other = staff("reviewer", "outside", "elsewhere")
    arb = staff("adjudicator", "judge")
    student = learner("learner")
    for i in range(3):
        learner(str(i), research=False)
    learner("declined", False, False)
    assert teacher.get(ROOT + "desk").json()["suppressed"]
    learner("fifth", research=False)
    data = teacher.get(ROOT + "desk").json()
    assert len(data["learners"]) == data["recurring"] == 5
    target = next(i for i in data["learners"] if i["alias"] == "learner")
    flag = target["attempts"][0]["flag_id"]
    action = ROOT + "flag/" + target["id"] + "/" + flag
    assert a.put(action, json={"decision": "withdrawn"}).status_code == 403
    assert teacher.put(action, json={"decision": "withdrawn"}).is_success
    with Session() as s:
        assert s.get(Feedback, flag).rating == "withdrawn"
    assert teacher.put(
        ROOT + "suggest/" + target["id"], json={"slug": "pair-mean"}
    ).is_success
    assert student.get(ROOT + "mine").json()["suggestion"] == "pair-mean"
    assert student.get(ROOT + "desk").status_code == 401
    assert other.get(ROOT + "desk").json()["queue"] == []
    queue = a.get(ROOT + "desk").json()["queue"]
    assert (
        len(queue) == 1
        and "SECRET_STUDENT_CODE" not in str(queue)
        and "PRIVATE_MODEL_TIP" not in str(queue)
    )
    url = ROOT + "label/" + queue[0]["id"]
    vote = dict(label="index_reuse", evidence=["two-sum-1", "pair-difference-1"])
    assert other.post(url, json=vote).status_code == 404
    assert teacher.post(url, json=vote).status_code == 403
    assert (
        a.post(url, json=vote, headers={"x-class-session": "wrong"}).status_code == 403
    )
    assert (
        a.post(url, json=vote, headers={"origin": "https://example.org"}).status_code
        == 403
    )
    assert a.post(url, json=dict(vote, evidence=["other"])).status_code == 422
    assert a.post(url, json=dict(vote, label="optimisation")).status_code == 422
    assert a.post(url, json=dict(vote, evidence=["two-sum-1"])).status_code == 422
    assert a.post(url, json=vote).is_success
    assert a.post(url, json=vote).status_code == 409
    assert b.get(ROOT + "desk").json()["queue"][0]["prior"] == []
    assert b.post(url, json=dict(vote, label="no_pattern")).is_success
    with Session() as s:
        assert not export_rows(s, "lab")
    assert len(arb.get(ROOT + "desk").json()["queue"][0]["prior"]) == 2
    assert arb.post(url, json=vote).is_success
    with Session() as s:
        rows = export_rows(s, "lab")
        assert len(rows) == 1 and rows[0]["adjudicated_label"] == "index_reuse"
    student.put(
        ROOT + "choices", json=dict(share=False, research=False)
    ).raise_for_status()
    with Session() as s:
        assert s.scalar(select(Window)) is None
    assert teacher.get(ROOT + "desk").json()["suppressed"]
    with Session.begin() as s:
        s.scalar(select(Member).filter_by(alias="mentor")).revoked = time.time()
    assert teacher.get(ROOT + "desk").status_code == 401
    assert a.post(ROOT + "logout").is_success
    assert a.get(ROOT + "desk").status_code == 401


def test_export_and_withdrawal(tmp_path, monkeypatch):
    import class_admin
    import pytest
    import sys
    import os

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    old = Session.kw["bind"]
    Base.metadata.create_all(engine)
    Session.configure(bind=engine)
    mask = os.umask(0o077)
    monkeypatch.setattr(class_admin, "ROOT", tmp_path)

    def command(action):
        monkeypatch.setattr(sys, "argv", ["class_admin.py", action, "lab", "release"])
        class_admin.main()

    try:
        students = [learner("S" + str(i), share=False) for i in range(5)]
        with pytest.raises(SystemExit):
            command("export")
        for reviewer in ("one", "two"):
            c = staff("reviewer", reviewer)
            queue = c.get(ROOT + "desk").json()["queue"]
            assert len(queue) == 5
            for p in queue:
                c.post(
                    ROOT + "label/" + p["id"],
                    json=dict(
                        label="index_reuse", evidence=["two-sum-1", "pair-difference-1"]
                    ),
                ).raise_for_status()
        command("export")
        file = tmp_path / "reviewed/release/windows.jsonl"
        assert (
            len(file.read_text().splitlines()) == 5 and file.stat().st_mode & 0o077 == 0
        )
        assert "SECRET_STUDENT_CODE" not in file.read_text()
        command("validate")
        students[0].put(
            "/api/v1/me/consent", json={"enabled": False}
        ).raise_for_status()
        with pytest.raises(SystemExit):
            command("validate")
    finally:
        os.umask(mask)
        Session.configure(bind=old)
        engine.dispose()
