import time, os, random, re
import httpx, subprocess
import sandbox
from store import PILOT, pulse, HEARTBEAT, Workspace, Learning, Feedback
from verify_runner import verify
from sqlalchemy.exc import OperationalError
from sqlalchemy import select, update
from store import Session, Job, MODE, uid
from problem import TASKS, NEW, private_cases, check, fixture, stdin
from learning import slug_of
import editorial
import diagnostics
from store import Edition


def provider(method, path, **kwargs):
    url = os.environ["JUDGE_URL"]
    if not url.startswith("https://"):
        raise ValueError("HTTPS required")
    response = httpx.request(
        method,
        url.rstrip("/") + path,
        headers={"X-Auth-Token": os.environ["JUDGE_TOKEN"]},
        timeout=6,
        trust_env=False,
        **kwargs,
    )
    response.raise_for_status()
    return response.json()


def compiler():
    language = int(os.environ["CPP17_ID"])
    if not any(
        r["id"] == language and "C++" in r["name"] and "17" in r["name"]
        for r in provider("GET", "/languages")
    ):
        raise ValueError("Check the configured compiler")
    return language


def persist(job, **fields):
    with Session.begin() as s:
        changed = s.execute(
            update(Job)
            .where(
                Job.id == job.id,
                Job.status == "running",
                Job.lease == job.lease,
                Job.available > time.time(),
            )
            .values(**fields)
        )
        if not changed.rowcount:
            raise RuntimeError("Lost lease")


def execute(job, index, a, t, language):
    key = str(index)
    token = job.receipts.get(key)
    if key not in job.receipts:
        job.receipts[key] = None
        persist(job, receipts=job.receipts, available=time.time() + 90)
        token = provider(
            "POST",
            "/submissions?wait=false",
            json=dict(
                source_code=job.source,
                stdin=stdin(a, t),
                language_id=language,
                cpu_time_limit=2,
                wall_time_limit=5,
                memory_limit=262144,
                max_file_size=64,
                enable_network=False,
            ),
        )["token"]
        job.receipts[key] = token
        persist(job, receipts=job.receipts)
    if not token or not re.fullmatch("[a-zA-Z0-9-]+", token):
        raise ValueError("Unknown delivery")
    for _ in range(20):
        r = provider("GET", f"/submissions/{token}?fields=status,stdout,compile_output")
        code = r["status"]["id"]
        if code in (1, 2):
            time.sleep(0.5)
            continue
        if code == 3:
            return None, r.get("stdout") or ""
        if code == 6:
            message = re.sub(r"/[^\s:]+/", "", r.get("compile_output") or "")[:400]
            return "compile_error", message
        return {
            5: "time_limit",
            13: "infrastructure_error",
            14: "infrastructure_error",
        }.get(code, "runtime_error"), ""
    raise TimeoutError()


MESSAGES = {
    "time_limit": "Time limit exceeded. Check loop termination and complexity.",
    "compile_limit": "Compilation exceeded its resource limit.",
    "runtime_error": "Program exited abnormally.",
    "memory_limit": "Memory limit exceeded.",
    "output_limit": "Output exceeded 64 KiB.",
    "infrastructure_error": "The runner was unavailable. Try again.",
    "wrong_answer": "Check the distinct positions and output format.",
}


def grade(job, verified=None):
    rows = []
    slug = slug_of(job)
    _, purpose, rule, _, samples = TASKS[slug]
    hidden = private_cases(slug)
    if getattr(job, "edition", None):
        with Session() as s:
            edition = s.get(Edition, job.edition)
            if not edition or editorial.version(slug, edition) != job.version:
                raise ValueError("Version unavailable")
            hidden = editorial.tests(slug, edition)
    elif job.version != slug + "-v1":
        raise ValueError("Unknown version")
    cases = samples + (
        [(a, t, None) for a, t in hidden] if job.kind == "submit" else []
    )
    batch = None
    language = None
    if job.mode == "remote":
        if PILOT:
            import remote_judge

            batch = remote_judge.batch(job, cases, persist, lambda: pulse("judge"))
        else:
            language = compiler()
    if job.mode == "docker":
        if not verified:
            raise sandbox.RunnerError("Isolation checks required")
        compiler_image, runtime_image = verified
        error, binary = sandbox.compile_source(compiler_image, job.source)
        if error:
            return dict(
                verdict=error,
                message=binary or MESSAGES.get(error, "Compilation failed."),
                rows=[],
                skipped=len(cases),
            ), None
    deadline = time.monotonic() + 30
    verdict, message, first_tag = "accepted", "All required cases passed.", None
    observations = []
    attempted = 0
    for index, (a, t, expected) in enumerate(cases):
        if time.monotonic() >= deadline:
            break
        error = None
        if job.mode == "docker":
            persist(job, available=time.time() + 90)
            error, out = sandbox.run_case(runtime_image, binary, stdin(a, t))
        elif batch is not None:
            error, out = batch[index]
        elif language:
            persist(job, available=time.time() + 90)
            error, out = execute(job, index, a, t, language)
        else:
            out = fixture(job.source, a, t)
            if out is None:
                return dict(
                    verdict="ungraded", message="Unsupported simulated source.", rows=[]
                ), None
        attempted += 1
        tag = error or check(a, t, out, rule)
        if slug in NEW and not error:
            observations.append((tag, " ".join(out.split())))
        if expected is not None:
            rows.append(
                dict(
                    input=stdin(a, t),
                    expected=expected,
                    actual=out[:400],
                    passed=tag == "accepted",
                    error=error,
                )
            )
        if tag != "accepted" and (
            verdict == "accepted" or error == "infrastructure_error"
        ):
            first_tag = tag
            verdict = error or "wrong_answer"
            message = MESSAGES.get(verdict, "Compilation failed.")
            if slug in NEW and not error:
                message = "Output differs. Check the task contract and trace a sample."
            if expected is not None and error == "compile_error":
                message = out
            if expected is not None and tag == "self_pair":
                message = "Both indices point to the same element. Try tracing the first comparison."
        if error or job.mode == "fake" and tag != "accepted":
            break
    if slug in NEW and verdict == "wrong_answer":
        first_tag = (
            diagnostics.corroborate(observations, len(cases))
            if job.kind == "submit"
            else "mismatch"
        )
    if attempted < len(cases) and verdict == "accepted":
        verdict = "infrastructure_error"
        message = MESSAGES[verdict]
    return dict(
        verdict=verdict, message=message, rows=rows, skipped=len(cases) - attempted
    ), first_tag


def tick(verified=None):
    with Session.begin() as s:
        j = s.scalar(
            select(Job)
            .where(
                Job.status != "completed",
                Job.mode == MODE,
                Job.available <= time.time(),
            )
            .order_by(Job.available)
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        if not j:
            return False
        j.lease = uid()
        j.status = "running"
        j.available = time.time() + 90
        j.attempts += 1
    try:
        if j.attempts > 3:
            raise TimeoutError()
        result, tag = grade(j, verified)
    except (
        sandbox.RunnerError,
        subprocess.SubprocessError,
        OSError,
        httpx.HTTPError,
        TimeoutError,
        ValueError,
        KeyError,
        TypeError,
    ):
        if j.attempts < 3 and None not in j.receipts.values():
            persist(
                j,
                status="queued",
                available=time.time() + 2**j.attempts + random.random(),
            )
            return True
        result, tag = (
            dict(
                verdict="infrastructure_error",
                message="Runner unavailable. No learning penalty.",
                rows=[],
            ),
            None,
        )
    with Session.begin() as s:
        w = s.get(Workspace, j.workspace, with_for_update=True)
        now = time.time()
        changed = s.execute(
            update(Job)
            .where(
                Job.id == j.id,
                Job.status == "running",
                Job.lease == j.lease,
                Job.available > now,
            )
            .values(status="completed", result=result, tag=tag)
        )
        state = s.get(Learning, w.id)
        if (
            changed.rowcount
            and state
            and j.created >= state.since
            and j.kind == "submit"
            and (
                not j.replaces
                or s.scalar(select(Feedback.attempt).filter_by(attempt=j.replaces))
                is not None
            )
            and j.mode != "fake"
            and result["verdict"] not in ("infrastructure_error", "ungraded")
        ):
            s.add(Feedback(attempt=j.id, workspace=w.id, completed=now))
    return True


if __name__ == "__main__":
    import signal

    def stop_worker(*_):
        if MODE == "docker":
            HEARTBEAT.unlink(missing_ok=True)
        raise SystemExit(0)

    signal.signal(signal.SIGTERM, stop_worker)
    signal.signal(signal.SIGINT, stop_worker)
    verified = None
    if MODE == "docker":
        HEARTBEAT.unlink(missing_ok=True)
        verified = verify()
    last_check = 0
    while True:
        try:
            if verified and time.monotonic() - last_check > 5:
                if sandbox.images() != verified:
                    HEARTBEAT.unlink(missing_ok=True)
                    raise SystemExit("Images changed. Restart for isolation checks.")
                sandbox.cleanup_expired()
                HEARTBEAT.touch()
                last_check = time.monotonic()
            if PILOT:
                if MODE != "remote":
                    raise SystemExit("Pilot locked")
                if time.monotonic() - last_check > 3:
                    import remote_judge

                    remote_judge.check_profile()
                    pulse("judge")
                    last_check = time.monotonic()
            if not tick(verified):
                time.sleep(0.3)
        except (
            RuntimeError,
            sandbox.RunnerError,
            OperationalError,
            httpx.HTTPError,
            ValueError,
            OSError,
        ):
            if PILOT:
                from pathlib import Path

                Path("/pulse/judge").unlink(missing_ok=True)
                last_check = 0
            if verified:
                HEARTBEAT.unlink(missing_ok=True)
            time.sleep(1)
