"""Smoke test of the HTTPS pilot. Uses a revoked test account without research consent."""

import secrets, ssl, subprocess, uuid
from pathlib import Path
import httpx

base = Path("private/pilot")
origin = (
    "https://"
    + next(
        line.split("=")[1]
        for line in (base / "config.env").read_text().splitlines()
        if line.startswith("LAN_IP=")
    )
    + ":8443"
)
tls = ssl.create_default_context(cafile=str(base / "Pilot-CA.crt"))
group = "Smoke" + secrets.token_hex(5)


def client():
    return httpx.Client(
        base_url=origin + "/api/v1/",
        headers={"Origin": origin, "X-Practice": "1"},
        verify=tls,
        trust_env=False,
    )


def admin(action, name, *args):
    subprocess.run(
        ["infra/pilot", action, group, name, *args],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    if action != "revoke":
        return (base / "codes" / (group + "-" + name + ".txt")).read_text()


def authorize(c, response):
    response.raise_for_status()
    c.headers["Authorization"] = "Bearer " + response.json()["access"]
    c.headers["X-CSRF"] = c.cookies["__Host-cl-csrf"]


def run():
    student = client()
    assert student.get("classes/desk").status_code == 401
    assert student.post("sessions").status_code == 401
    assert student.post("classes/login", json={"code": "x" * 44}).status_code == 404
    people = {}
    for alias, role in [
        ("A", "student"),
        ("B", "student"),
        ("C", "instructor"),
        ("D", "reviewer"),
    ]:
        code = admin(
            "invite",
            alias,
            "--role",
            role,
            *(["--split", "dev"] if role == "student" else []),
        )
        c = client()
        data = dict(cohort=group, alias=alias, password=secrets.token_urlsafe(20))
        people[alias] = (c, data)
        info = dict(data, code=code)
        assert (
            c.post(
                "auth/register", json=info, headers={"Origin": "https://wrong.invalid"}
            ).status_code
            == 403
        )
        r = c.post("auth/register", json=info)
        authorize(c, r)
        assert c.post("auth/register", json=info).status_code == 401
        assert all(x.secure for x in c.cookies.jar)
        if role != "student":
            assert c.get("classes/desk").json()["role"] == role
            assert c.post("sessions").status_code == 403
    a, credentials = people["A"]
    b, _ = people["B"]
    assert a.get("classes/desk").status_code == 403
    x = a.post("sessions").json()
    remote = (base / "remote.enabled").exists()
    assert x["mode"] == ("remote" if remote else "locked")
    path = "sessions/" + x["id"] + "/draft"
    body = dict(source="int main(){return 0;}", revision=0)
    assert a.put(path, json=body).status_code == 200
    assert b.put(path, json=body).status_code == 404

    def submit(kind, source):
        key = {"Idempotency-Key": str(uuid.uuid4())}
        payload = dict(session_id=x["id"], source=source, kind=kind)
        response = a.post("submissions", json=payload, headers=key)
        if not remote:
            assert response.status_code == 503
            return
        response.raise_for_status()
        job = response.json()["id"]
        assert a.post("submissions", json=payload, headers=key).json()["id"] == job
        assert b.get("submissions/" + job).status_code == 404
        for _ in range(120):
            time.sleep(0.3)
            data = a.get("submissions/" + job).json()
            if data["status"] == "completed" and data["feedback_status"] != "pending":
                assert data["mode"] == "remote" and "receipts" not in data
                return data
        raise TimeoutError("Job did not complete")

    if remote:
        import time, sys

        sys.path.insert(0, "api")
        from problem import FIX, BUG

        a.put("me/consent", json={"enabled": True}).raise_for_status()
        assert not a.get("classes/mine").json()["study_open"]
        assert (
            a.put(
                "classes/choices",
                json=dict(share=False, research=True, version="distinct-v1"),
            ).status_code
            == 409
        )
        run = submit("run", FIX)
        assert (
            run["result"]["verdict"] == "accepted"
            and run["feedback_status"] == "skipped"
        )
        assert len(run["result"]["rows"]) == 3
        wrong = submit("submit", BUG)
        assert wrong["result"]["verdict"] == "wrong_answer" and wrong["feedback"]
        passed = submit("submit", FIX)
        assert (
            passed["result"]["verdict"] == "accepted"
            and passed["result"]["skipped"] == 0
        )
        assert len(passed["result"]["rows"]) == 3 and passed["feedback"]
        assert submit("run", "int main( {")["result"]["verdict"] == "compile_error"
        print(
            "Remote C++17 sample run, negative and accepted submissions, compile errors, feedback and replay passed."
        )
        a.put("me/consent", json={"enabled": False}).raise_for_status()
    else:
        submit("submit", body["source"])
    second = client()
    authorize(second, second.post("auth/login", json=credentials))
    assert second.post("sessions").json()["source"] == body["source"]
    assert second.put(path, json=body).status_code == 409
    stale = client()
    stale.cookies.update(a.cookies)
    stale.headers["X-CSRF"] = a.headers["X-CSRF"]
    assert a.post("auth/refresh", headers={"X-CSRF": "no"}).status_code == 403
    authorize(a, a.post("auth/refresh"))
    assert stale.post("auth/refresh").status_code == 401
    assert a.post("sessions").status_code == 401
    assert second.post("sessions").status_code == 200
    reset = admin("reset", "A")
    assert second.post("sessions").status_code == 401
    credentials["password"] = secrets.token_urlsafe(20)
    authorize(a, a.post("auth/register", json=dict(credentials, code=reset)))
    assert a.post("sessions").json()["source"] == body["source"]
    assert a.post("auth/logout").is_success and a.post("sessions").status_code == 401
    admin("revoke", "D")
    assert people["D"][0].get("classes/desk").status_code == 401
    print(
        "Verified TLS, access control, drafts across devices, grading policy, rotation, reuse, reset, logout and revocation."
    )


if __name__ == "__main__":
    try:
        run()
    finally:
        for alias in "ABCD":
            if (base / "codes" / (group + "-" + alias + ".txt")).exists():
                admin("revoke", alias)
