import os, random, uuid

os.environ.update(DATABASE_URL="sqlite://", JUDGE_MODE="fake", APP_ENV="test")
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from main import app
from store import Session, Base, Job
from problem import check, exists, BUG, FIX
from worker import tick


def test_checker():
    assert check([3, 4, 5], 6, "0 0") == "self_pair"
    assert check([3, 3], 6, "1 0") == "accepted"
    assert check([1, 4, 2, 3], 5, "2 3") == "accepted"
    assert check([], 0, "NONE") == "accepted"
    assert check([1], 2, "-1 0") == "invalid_index"
    assert check([1], 2, "0 " * 40000) == "output_limit"
    rng = random.Random(7)
    for _ in range(1000):
        a = [rng.randrange(-8, 9) for _ in range(rng.randrange(18))]
        target = rng.randrange(-16, 17)
        assert exists(a, target) == any(
            x + y == target for i, x in enumerate(a) for y in a[i + 1 :]
        )


def test_journey():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Session.configure(bind=engine)
    Base.metadata.create_all(engine)
    c = TestClient(app, headers={"x-practice": "1"})
    p = "/api/v1/"
    w = c.post(p + "sessions").json()["id"]

    def send(key, source):
        return c.post(
            p + "submissions",
            json=dict(session_id=w, source=source, kind="submit"),
            headers={"Idempotency-Key": key},
        )

    key = str(uuid.uuid4())
    first = send(key, BUG).json()["id"]
    assert send(key, BUG).json()["id"] == first
    assert send(key, FIX).status_code == 409
    assert send(str(uuid.uuid4()), FIX).status_code == 429
    path = p + "sessions/" + w
    for status in [200, 409]:
        assert (
            c.put(path + "/draft", json=dict(revision=0, source=FIX)).status_code
            == status
        )
    c.post(path + "/hints?level=1")
    assert tick()
    assert not tick()
    url = p + "submissions/" + first
    result = c.get(url).json()
    assert (
        result["hints"] == 0
        and result["source"] == BUG
        and result["result"]["verdict"] == "wrong_answer"
    )
    stranger = TestClient(app, headers={"x-practice": "1"})
    stranger.post(p + "sessions")
    assert stranger.get(url).status_code == 404
    assert stranger.post(path + "/hints?level=1").status_code == 404
    second = send(str(uuid.uuid4()), FIX).json()["id"]
    with Session.begin() as s:
        job = s.get(Job, second)
        job.status = "running"
        job.available = 0
    assert tick()
    history = c.get(p + "me/history").json()
    assert len(history) == 2 and history[0]["hints"] == 1
    assert len(history[0]["result"]["rows"]) == 3
    assert history[0]["result"]["verdict"] == "accepted"
    assert "receipts" not in history[0]


def test_authored_reference(tmp_path):
    # Only compile the fixed author reference. The application never calls this.
    import subprocess
    from pathlib import Path
    from problem import PRIVATE, SAMPLES, stdin

    reference = Path(__file__).with_name("reference.cpp")
    binary = tmp_path / "reference"
    subprocess.run(["c++", "-std=c++17", str(reference), "-o", str(binary)], check=True)
    rng = random.Random(31)
    cases = PRIVATE + [(a, t) for a, t, _ in SAMPLES]
    for _ in range(60):
        cases.append(
            (
                [rng.randint(-20, 20) for _ in range(rng.randrange(25))],
                rng.randint(-25, 25),
            )
        )
    for a, t in cases:
        result = subprocess.run(
            [binary],
            input=stdin(a, t),
            text=True,
            capture_output=True,
            check=True,
            timeout=3,
        )
        assert check(a, t, result.stdout) == "accepted"
        assert (result.stdout.strip() != "NONE") == any(
            v + w == t for i, v in enumerate(a) for w in a[i + 1 :]
        )
