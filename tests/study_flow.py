"""Standalone disposable PostgreSQL rehearsal. Never connects to either classroom."""

import os, secrets, subprocess, sys, time, json
from pathlib import Path
from contextlib import contextmanager


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
os.chdir(ROOT / "api")


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


@contextmanager
def isolated():
    os.environ["POSTGRES_PASSWORD"] = secrets.token_hex(32)
    cid = docker(
        "run",
        "--rm",
        "-d",
        "-e",
        "POSTGRES_PASSWORD",
        "-e",
        "POSTGRES_DB=classroom",
        "-p",
        "127.0.0.1::5432",
        "postgres:17",
    )
    try:
        port = docker("port", cid, "5432/tcp").split(":")[-1]
        for _ in range(50):
            if (
                subprocess.run(
                    [
                        "docker",
                        "exec",
                        cid,
                        "pg_isready",
                        "-h",
                        "127.0.0.1",
                        "-U",
                        "postgres",
                    ],
                    stdout=subprocess.DEVNULL,
                ).returncode
                == 0
            ):
                break
            time.sleep(0.4)
        for k in ("RUNTIME_PASS", "GRADER_PASS", "FEEDBACK_PASS", "JWT_SECRET"):
            os.environ[k] = secrets.token_hex(32)

        def url(user, key):
            return f"postgresql+psycopg://{user}:{os.environ[key]}@127.0.0.1:{port}/classroom"

        os.environ.update(
            APP_ENV="pilot",
            STUDENT_ENROLLMENT="open",
            WEB_ORIGIN="https://testserver",
            JUDGE_MODE="locked",
            DATABASE_URL=url("postgres", "POSTGRES_PASSWORD"),
        )
        subprocess.run([sys.executable, "migrate_pilot.py"], check=True)
        os.environ.update(
            JUDGE_MODE="remote",
            RUNNER_VERIFIED="yes",
            DATABASE_URL=url("practice", "RUNTIME_PASS"),
        )
        yield url("tutor", "FEEDBACK_PASS")
    finally:
        docker("rm", "-f", cid)


def run(tutor_url):
    from sqlalchemy import create_engine, select
    from sqlalchemy.orm import Session as SQLSession
    from fastapi.testclient import TestClient
    from store import Session, Job, Feedback, Learning
    from class_models import Study, Member, Window
    from cohort import issue, freeze
    from main import app
    from study import allowed, VERSION, TASKS
    from study_admin import action, complexity, release
    import pytest

    tutor = create_engine(tutor_url)
    name = "Rehearsal"

    def operate(op, **kwargs):
        with Session.begin() as s:
            return action(s, dict(operation=op, cohort=name, **kwargs))

    assert operate("prepare", size=30, final=6)["reserved"] == {"dev": 24, "final": 6}
    with Session() as s:
        assert not s.scalar(select(Member))
        with pytest.raises(ValueError):
            allowed(s.get(Study, name), "Student001")
    with pytest.raises(ValueError):
        operate("export")
    operate(
        "open",
        days=1,
        confirmed=True,
        reference="TEST ONLY",
        terms="Disposable database for automated software checks only.",
    )

    def register(alias, group=name, staff_role=None):
        with Session.begin() as s:
            role, split = (
                (staff_role, None) if staff_role else allowed(s.get(Study, name), alias)
            )
            code = issue(s, group, alias, role, split, 3)
        c = TestClient(
            app,
            base_url="https://testserver/api/v1/",
            headers={
                "origin": "https://testserver",
                "x-forwarded-proto": "https",
                "x-practice": "1",
            },
        )
        if role == "student":
            os.environ["STUDENT_ENROLLMENT"] = "closed"
            assert (
                c.post(
                    "auth/register",
                    json=dict(
                        cohort=group,
                        alias=alias,
                        code=code,
                        password=secrets.token_urlsafe(18),
                    ),
                ).status_code
                == 403
            )
            os.environ["STUDENT_ENROLLMENT"] = "open"
        r = c.post(
            "auth/register",
            json=dict(
                cohort=group, alias=alias, code=code, password=secrets.token_urlsafe(18)
            ),
        )
        r.raise_for_status()
        c.headers["Authorization"] = "Bearer " + r.json()["access"]
        return c

    def attempt(wid, slug):
        with Session.begin() as s:
            j = Job(
                workspace=wid,
                source="PRIVATE SOURCE",
                key=slug,
                kind="submit",
                mode="remote",
                version=slug + "-v1",
                result={"verdict": "accepted"},
                hints=0,
                status="completed",
            )
            s.add(j)
            s.flush()
            f = Feedback(
                attempt=j.id, workspace=wid, completed=time.time(), status="fallback"
            )
            s.add(f)
            key = j.id
        with SQLSession(tutor) as s, s.begin():
            freeze(s, s.get(Learning, wid), s.get(Feedback, key).completed)
        return key

    a, b, arb = [register(k) for k in ("ReaderA", "ReaderB", "Referee")]
    # All actions use the disposable database and real limited application role.
    route = "classes/problems/two-sum"
    assert a.get(route).json()["locked"]
    assert a.post(route, json={"action": "freeze", "generation": 0}).status_code == 409
    author = register("Editor", "FictionalContent", "instructor")
    reviewer = register("Reader", "FictionalContent", "reviewer")
    document = author.get(route).json()["document"]
    document.update(reason="Include an additional signed pair.", extra=["2 -17 -6 -11"])
    for index, (actor, change_name) in enumerate(
        [
            (author, "save"),
            (author, "test"),
            (author, "submit"),
            (reviewer, "approve"),
            (reviewer, "publish"),
        ]
    ):
        response = actor.post(
            route,
            json=dict(
                action=change_name,
                revision=2 if index else None,
                generation=index,
                document=document if not index else None,
                note="Reviewed signed examples.",
            ),
        )
        response.raise_for_status()
    assert (
        reviewer.get(route).json()["active"] == 2 and a.get(route).json()["active"] == 1
    )
    assert len(author.get(route).json()["tasks"]) == 84
    expanded = "classes/problems/a01"
    assert author.get(expanded).json()["pending_review"]
    doc = author.get(expanded).json()["document"]
    doc.update(reason="Check one additional array.", extra=["3 -301 -302 -303"])
    for index, (actor, change_name) in enumerate(
        [
            (author, "save"),
            (author, "test"),
            (author, "submit"),
            (reviewer, "approve"),
            (reviewer, "publish"),
        ]
    ):
        actor.post(
            expanded,
            json=dict(
                action=change_name,
                revision=2 if index else None,
                generation=index,
                document=doc if not index else None,
                note="Checked negative inputs.",
            ),
        ).raise_for_status()
    practice = register("Fixture", "FictionalContent", "student")
    assert practice.post("sessions?slug=a01").json()["number"] == 2
    public = practice.get("problems/a01?number=2")
    assert public.is_success and "-301" not in public.text
    assert practice.post("sessions?slug=a02").status_code == 404
    assert practice.get(expanded).status_code == 403
    students = []
    for n in range(1, 6):
        c = register("Student%03d" % n)
        students.append(c)
        assert c.post("sessions?slug=a01").status_code == 404
        assert "a01" not in c.get("me/profile").text
        wid = c.post("sessions").json()["id"]
        choice = dict(research=True, share=False, complexity=n == 1, version=VERSION)
        assert c.put("classes/choices", json=choice).status_code == 409
        c.put("me/consent", json={"enabled": True}).raise_for_status()
        assert (
            c.put("classes/choices", json=dict(choice, version="old")).status_code
            == 409
        )
        c.put("classes/choices", json=choice).raise_for_status()
        for slug in TASKS[:2]:
            key = attempt(wid, slug)
            if n == 1:
                assert operate("complexity", key=key, decision="quadratic")["recorded"]
            else:
                with pytest.raises(ValueError):
                    operate("complexity", key=key)
        assert len(c.get("classes/mine").json()["progress"]) == 2
        attempt(wid, TASKS[2])
        with pytest.raises(ValueError):
            operate("complexity", key=key)
    queue = a.get("classes/desk").json()["queue"]
    assert (
        len(queue) == 5
        and "PRIVATE SOURCE" not in str(queue)
        and "Student001" not in str(queue)
    )
    vote = dict(label="no_pattern", evidence=["two-sum-1", "pair-difference-1"])
    for i, item in enumerate(queue):
        path = "classes/label/" + item["id"]
        a.post(path, json=vote).raise_for_status()
        assert all(not w["prior"] for w in b.get("classes/desk").json()["queue"])
        b.post(
            path, json=dict(vote, label="optimisation" if i == 0 else "no_pattern")
        ).raise_for_status()
    with pytest.raises(ValueError):
        operate("export")
    arb.post("classes/label/" + queue[0]["id"], json=vote).raise_for_status()
    rows = operate("export")
    assert (
        len(rows) == 5
        and "PRIVATE SOURCE" not in str(rows)
        and operate("status")["agreement"] == 0.8
    )
    subprocess.run(
        [
            str(ROOT / "private/dsa-venv/bin/python"),
            "-c",
            "import sys,json;from train_patterns import prepare; data=prepare(json.load(sys.stdin));assert len(data)==5 and all(len(r[2])==8 for r in data)",
        ],
        cwd=ROOT / "research",
        input=json.dumps(rows),
        text=True,
        check=True,
    )
    students[0].put(
        "classes/choices", json=dict(research=False, share=False)
    ).raise_for_status()
    with pytest.raises(ValueError):
        operate("export")
    operate("close")
    assert a.get("classes/desk").json()["queue"] == []
    print(
        "Isolated pilot rehearsal passed. Five reviewed fixtures, disagreement, withdrawal, expiry and zero live labels."
    )


if __name__ == "__main__":
    with isolated() as url:
        run(url)
