"""Run only on an empty pilot before enrolling anyone. Costs one lease interval."""

import secrets
import subprocess
import time
import uuid
from pathlib import Path
from pilot import admin, authorize, client, group


def query(sql):
    return subprocess.check_output(
        [
            "docker",
            "exec",
            "cognitive-pilot-db-1",
            "psql",
            "-U",
            "postgres",
            "-d",
            "classroom",
            "-Atc",
            sql,
        ],
        text=True,
    ).strip()


if (
    query(
        "SELECT count(*) FROM class_members WHERE revoked IS NULL AND password_hash IS NOT NULL"
    )
    != "0"
    or query("SELECT count(*) FROM attempts WHERE status!='completed'") != "0"
):
    raise SystemExit("Requires empty pilot with no active accounts or jobs")
name = "Probe"
code = admin("invite", name, "--role", "student", "--split", "dev")
c = client()
try:
    authorize(
        c,
        c.post(
            "auth/register",
            json=dict(
                cohort=group, alias=name, password=secrets.token_urlsafe(24), code=code
            ),
        ),
    )
    workspace = c.post("sessions").json()["id"]
    c.put("me/consent", json={"enabled": True}).raise_for_status()
    payload = dict(
        session_id=workspace,
        source=Path("api/reference.cpp").read_text(),
        kind="submit",
    )
    headers = {"Idempotency-Key": str(uuid.uuid4())}
    jid = str(
        uuid.UUID(
            c.post("submissions", json=payload, headers=headers)
            .raise_for_status()
            .json()["id"]
        )
    )
    sql = f"SELECT md5(receipts::text) FROM attempts WHERE id='{jid}' AND receipts->>'0' IS NOT NULL"
    for _ in range(30):
        before = query(sql)
        if before:
            break
        time.sleep(0.05)
    if not before:
        raise RuntimeError("No receipts")
    subprocess.run(
        ["docker", "restart", "-t", "1", "cognitive-pilot-judge-1"], check=True
    )
    assert query(f"SELECT status FROM attempts WHERE id='{jid}'") == "running"
    print(
        "Worker restarted after confirmed receipts. Waiting for lease expiry.",
        flush=True,
    )
    for _ in range(116):
        data = c.get("submissions/" + jid).raise_for_status().json()
        if data["status"] == "completed" and data["feedback_status"] != "pending":
            break
        time.sleep(1)
    assert data["result"]["verdict"] == "accepted" and data["feedback"]
    assert query(sql) == before
    assert query(f"SELECT attempts FROM attempts WHERE id='{jid}'") == "2"
    assert query(f"SELECT count(*) FROM feedback WHERE attempt='{jid}'") == "1"
    assert c.post("submissions", json=payload, headers=headers).json()["id"] == jid
    assert len(c.get("me/history").json()) == 1
    print("Passed single result, original receipts, two claims, one feedback record.")
finally:
    c.put("me/consent", json={"enabled": False})
    admin("revoke", name)
