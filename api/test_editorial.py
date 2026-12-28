"""Fictional workspaces. The same scenario can use a verified local C++17 runner."""

import uuid
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool
from test_classes import client, staff, invite, ROOT
from class_models import Member, Audit, Study
from store import Base, Session, Job
import editorial, main, learning, worker

P = "/api/v1/"
E = ROOT + "problems/"


def act(c, action, slug="a01", status=200, **data):
    state = c.get(E + slug).json()
    payload = dict(
        action=action,
        generation=state["generation"],
        revision=(state["draft"] or {}).get("number"),
    )
    r = c.post(E + slug, json={**payload, **data})
    assert r.status_code == status, (action, r.status_code)


@pytest.fixture(autouse=True)
def isolated():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    old = Session.kw["bind"]
    Session.configure(bind=engine)
    Base.metadata.create_all(engine)
    try:
        yield
    finally:
        Session.configure(bind=old)
        engine.dispose()


def content():
    return dict(
        editorial.base("a01"),
        title="Find the maximum",
        reason="Also check sequences consisting entirely of negative values.",
        extra=["3\n-301 -302 -303"],
    )


def test_roles_and_lock():
    a = staff("instructor", "Writer")
    b = staff("reviewer", "Reader")
    other = staff("reviewer", "Independent", "Another")
    assert client().get(E + "a01").status_code == 401
    assert staff("adjudicator", "Ref").get(E + "a01").status_code == 403
    assert (
        a.post(
            E + "a01",
            json={"action": "freeze", "generation": 0},
            headers={"x-class-session": ""},
        ).status_code
        == 403
    )
    act(a, "save", document=dict(content(), extra=["1\n8 9"]), status=422)
    act(a, "save", document=dict(content(), extra=["1\n7"]), status=422)
    act(a, "save", document=content())
    act(a, "test", generation=0, status=409)
    act(a, "submit", status=409)
    act(a, "test")
    act(a, "submit")
    act(a, "approve", note="Cannot self-approve", status=403)
    act(other, "approve", note="Cannot see the draft", status=409)
    assert other.get(E + "a01/versions/2").status_code == 404
    act(b, "publish", status=409)
    act(b, "reject", note="Clarify the limits")
    act(b, "save", document=content())
    act(b, "test")
    act(b, "submit")
    act(b, "approve", note="Cannot approve my own writing", status=403)
    with Session.begin() as s:
        s.scalar(select(Member).filter_by(alias="Reader")).revoked = 1
    assert b.get(E + "a01").status_code == 401
    with Session.begin() as s:
        s.add(Study(cohort="lab", allocation={}, created=1))
    act(a, "save", document=content(), status=409)


def test_all_manifests():
    for slug in editorial.TASKS:
        d = dict(editorial.base(slug), reason="Content review fixture")
        assert editorial.verify(slug, d)
    for slug, raw in [
        ("g06", "60 0"),
        ("d04", "30 " + "0 " * 30),
        ("two-sum", "1 2 4 5"),
    ]:
        with pytest.raises(ValueError):
            editorial.parse(slug, raw)


def journey(verified=None):
    a = staff("instructor", "Writer")
    b = staff("reviewer", "Reader")
    c = client()
    w = c.post(P + "sessions?slug=a01").json()["id"]
    c.post(ROOT + "join", json=dict(code=invite("student", "Demo"))).raise_for_status()
    c.put(P + "me/consent", json={"enabled": True}).raise_for_status()
    source = "#include <iostream>\nint main(){int n,x,b=-100;std::cin>>n;while(n--){std::cin>>x;if(x>b)b=x;}std::cout<<b;}"

    def send(number):
        return c.post(
            P + "submissions",
            json=dict(
                session_id=w, slug="a01", kind="submit", number=number, source=source
            ),
            headers={"Idempotency-Key": str(uuid.uuid4())},
        )

    orig = send(1)
    assert orig.status_code == 202
    jid = orig.json()["id"]
    url = P + "submissions/" + jid
    act(a, "save", document=content())
    act(a, "test")
    act(a, "submit")
    act(b, "approve", note="Checked statement, bounds and fixture coverage.")
    act(b, "freeze")
    assert c.post(P + "sessions?slug=a01").json()["frozen"]
    act(b, "publish")
    assert send(1).status_code in (409, 429)
    assert worker.tick(verified) and learning.tick()
    assert c.get(url).json()["result"]["verdict"] == "accepted"
    assert send(1).status_code == 409
    assert c.get(P + "problems/a01").status_code == 409
    public = c.get(P + "problems/a01?number=2")
    assert public.json()["title"] == content()["title"] and "-301" not in public.text
    assert c.get(url).json()["offer"]["number"] == 2
    assert c.get(P + "me/history").json()[0]["review_needed"]
    headers = {"Idempotency-Key": str(uuid.uuid4())}

    def rerun(viewer, allow=True):
        return viewer.post(
            url + "/regrade", json=dict(number=2, allow=allow), headers=headers
        )

    stranger = client()
    stranger.post(P + "sessions")
    assert rerun(stranger).status_code == 404
    assert rerun(c, False).status_code == 422
    r = rerun(c)
    assert r.status_code == 202
    assert rerun(c).json()["id"] == r.json()["id"]
    headers["Idempotency-Key"] = str(uuid.uuid4())
    assert rerun(c).status_code == 409
    assert worker.tick(verified) and learning.tick()
    corrected = c.get(P + "submissions/" + r.json()["id"])
    assert "-301" not in corrected.text
    assert corrected.json()["result"]["verdict"] == "wrong_answer"
    assert corrected.json()["prior"] == dict(version="a01-v1", verdict="accepted")
    assert c.get(url).json()["result"]["verdict"] == "accepted"
    report = c.get(P + "me/profile").json()
    group = report["groups"]["Arrays · Extrema scan · Easy"]
    assert group["solved"] == 0 and group["submits"] == 1 and not report["slots"]
    with Session() as s:
        assert s.query(Job).count() == 2
        assert s.query(Audit).filter(Audit.event.like("regrade:%")).count() == 1


def test_version_and_permission(monkeypatch):
    import remote_judge

    monkeypatch.setattr(main, "MODE", "remote")
    monkeypatch.setattr(main, "runner_ready", lambda: True)
    monkeypatch.setattr(worker, "MODE", "remote")
    monkeypatch.setattr(worker, "PILOT", True)
    monkeypatch.setattr(
        remote_judge,
        "batch",
        lambda j, cases, *args: [
            (None, str(max([-100] + list(map(int, raw.split()[1:])))))
            for raw, *_ in cases
        ],
    )
    journey()


if __name__ == "__main__":
    import os

    assert (
        main.MODE == worker.MODE == "docker"
        and os.environ["DATABASE_URL"] == "sqlite://"
    )
    Session.configure(
        bind=create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
    )
    Base.metadata.create_all(Session.kw["bind"])
    journey(worker.verify())
    print(
        "Isolated original and corrected C++ grades, learner consent, report rebuild and history verified"
    )
