"""Run all seven tasks against the isolated compiler with a disposable database."""

import os
import uuid
from unittest.mock import patch

os.environ.update(DATABASE_URL="sqlite://", JUDGE_MODE="docker", APP_ENV="test")
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from main import app
from store import Base, Session
from cohort import issue
from class_models import Window
import learning
from learning import DAY
from worker import tick
from verify_runner import verify
from review_solution import review


def exercise():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session.configure(bind=engine)
    images = verify()
    client = TestClient(app, headers={"x-practice": "1"})
    route = "/api/v1/"
    base = 1767571200
    now = [base]

    def profile():
        return client.get(route + "me/profile").json()

    def solve(slug, day, expression, assisted=False):
        now[0] = base + DAY * day
        session = client.post(route + "sessions", params={"slug": slug}).json()
        if assisted:
            client.post(
                route + "sessions/" + session["id"] + "/hints",
                params={"slug": slug, "level": 1},
            ).raise_for_status()
        code = session["source"].replace(
            "// Print two distinct indices or NONE.",
            """
        for(int i=0;i<n;i++)for(int j=i+1;j<n;j++)
          if (EXPRESSION){cout<<i<<" "<<j;return 0;}
        """.replace("EXPRESSION", expression),
        )
        response = client.post(
            route + "submissions",
            headers={"Idempotency-Key": str(uuid.uuid4())},
            json=dict(session_id=session["id"], slug=slug, kind="submit", source=code),
        )
        response.raise_for_status()
        job = response.json()["id"]
        assert tick(images)
        assert learning.tick()
        result = client.get(route + "submissions/" + job).json()
        assert result["result"]["verdict"] == "accepted", result["result"]
        assert result["feedback_status"] == "fallback"
        print(slug, "passed", flush=True)
        return job

    with (
        patch("time.time", side_effect=lambda: now[0]),
        patch("main.runner_ready", return_value=True),
    ):
        client.post(route + "sessions").raise_for_status()
        client.put(route + "me/consent", json={"enabled": True}).raise_for_status()
        with Session.begin() as s:
            code = issue(s, "test", "participant", "student", "dev", 3)
        client.post(route + "classes/join", json={"code": code}).raise_for_status()
        client.put(
            route + "classes/choices", json={"share": False, "research": True}
        ).raise_for_status()
        total = "a[i]+a[j]==target"
        gap = "abs(a[i]-a[j])==target"
        mean = "a[i]+a[j]==2*target"
        a = solve("two-sum", 0, total, True)
        b = solve("pair-difference", 0.01, gap)
        review(a, "test", "quadratic")
        review(b, "test", "quadratic")
        solve("pair-mean", 0.02, mean)
        assert client.post(route + "sessions?slug=balance").status_code == 404
        solve("pair-budget", 1.1, total)
        solve("sensor-gap", 2.2, gap)
        solve("balance", 7.1, mean)
        solve("relay", 14.2, total)
        with Session() as s:
            packet = s.query(Window).one().packet
            assert [t["slug"] for t in packet] == [
                "two-sum",
                "pair-difference",
                "pair-mean",
            ]
            assert [t["review"] for t in packet] == [False, False, None]
            assert "source" not in str(packet)
        print("Frozen review evidence from three actual C++ submissions passed")
        metrics = profile()["report"]["metrics"]
        assert [m["value"] for m in metrics] == [100, 100, 100, 0, None, 33.3, None], (
            metrics
        )
        assert profile()["slots"] == []
        print(
            "Seven tasks, reviewed efficiency, timing gates and exhausted queue passed"
        )


if __name__ == "__main__":
    exercise()
