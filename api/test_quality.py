"""Isolated instructor summaries. Never read classroom submissions."""

import time
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool
from test_classes import staff, learner, client, ROOT
from class_models import Member, Audit
from store import Session, Base, Learning
from quality import visible_count
from test_editorial import act, content

URL = ROOT + "quality"


@pytest.fixture(autouse=True)
def isolated():
    old = Session.kw["bind"]
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Session.configure(bind=engine)
    Base.metadata.create_all(engine)
    try:
        yield
    finally:
        Session.configure(bind=old)
        engine.dispose()


def test_inventory_roles_and_history():
    teacher = staff("instructor", "Teacher")
    other = staff("instructor", "other", "Second")
    assert client().get(URL).status_code == 401
    for role in ("reviewer", "adjudicator"):
        assert staff(role, role).get(URL).status_code == 403
    r = teacher.get(URL)
    assert r.headers["cache-control"] == "no-store"
    data = r.json()
    assert not data["skills"] and len(data["items"]) == 80
    assert sum(i["hidden"] for i in data["items"]) == 556
    assert sum(i["baseline"]["cpp"] for i in data["items"]) == 2152
    assert sum(i["level"] != i["baseline"]["review"] for i in data["items"]) == 5
    for action in ("save", "test", "submit"):
        act(teacher, action, **({"document": content()} if action == "save" else {}))
    own = teacher.get(URL + "?cohort=Second")
    assert "3\\n-301" not in own.text and "starter" not in own.text
    record = next(i for i in own.json()["items"] if i["slug"] == "a01")
    assert record["active"] == 1 and record["hidden"] == 6
    assert (
        record["history"][0]["extra"] == 1
        and record["history"][0]["status"] == "review"
    )
    assert not any(i["history"] for i in other.get(URL + "?cohort=lab").json()["items"])
    with Session.begin() as s:
        m = s.scalar(select(Member).filter_by(alias="Teacher"))
        m.role = "reviewer"
    assert teacher.get(URL).status_code == 403
    with Session.begin() as s:
        s.scalar(select(Member).filter_by(alias="Teacher")).revoked = time.time()
    assert teacher.get(URL).status_code == 401


def test_private_aggregates():
    teacher = staff("instructor", "Mentor")
    students = [learner("Sensitive" + str(i), research=False) for i in range(4)]
    assert not teacher.get(URL).json()["skills"]
    students.append(learner("Sensitive4", research=False))
    r = teacher.get(URL)
    assert all(
        x not in r.text
        for x in ["Sensitive", "SECRET_STUDENT_CODE", "PRIVATE_MODEL_TIP"]
    )
    group = r.json()["skills"][0]
    assert group["eligible"] == 5 and group["patterns"] == [
        {"tag": "self_pair", "count": 5}
    ]
    assert all(not c["outcomes"] for c in r.json()["cues"])
    assert (
        students[0]
        .put(ROOT + "choices", json=dict(share=False, diagnostics=True, research=False))
        .status_code
        == 422
    )
    students[0].put(
        ROOT + "choices", json=dict(share=False, research=False)
    ).raise_for_status()
    assert not teacher.get(URL).json()["skills"]
    assert visible_count(1, 12, 5) == visible_count(11, 12, 5) == None
    assert visible_count(6, 12, 5) == 6


def test_outcome_opt_in_and_withdrawal():
    from test_bank import grade_row

    teacher = staff("instructor", "Mentor")

    def outcomes():
        return next(
            c for c in teacher.get(URL).json()["cues"] if c["tag"] == "last_match"
        )["outcomes"]

    for i in range(5):
        c = learner("Test" + str(i), research=False)
        c.put(
            ROOT + "choices", json=dict(share=True, diagnostics=True, research=False)
        ).raise_for_status()
        assert c.get(ROOT + "mine").json()["diagnostics"]
        with Session.begin() as s:
            member = s.scalar(select(Member).filter_by(alias="Test" + str(i)))
            w = member.workspace
            # grade_row models a one-second attempt. Give the opt-in an earlier timestamp.
            member.shared -= 2
            s.get(Learning, w).since -= 2
            s.scalar(
                select(Audit).filter_by(actor=member.id, event="diagnostic-sharing:on")
            ).at -= 2
            for slug in ("b01", "b01", "b02"):
                grade_row(s, w, slug, time.time(), "suite2:last_match")
            assert len(s.get(Learning, w).reviews) == 1
        if i < 4:
            assert outcomes() is None
    assert outcomes()["pending"] == 5
    c.put(
        ROOT + "choices", json=dict(share=True, diagnostics=False, research=False)
    ).raise_for_status()
    assert outcomes() is None
    c.put(
        ROOT + "choices", json=dict(share=True, diagnostics=True, research=False)
    ).raise_for_status()
    assert outcomes() is None
