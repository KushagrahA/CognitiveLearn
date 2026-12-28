"""Client for the private Judge0 batch profile. No credentials in the API."""

import re
import ssl
import time
import httpx

URL = "https://host.docker.internal:19443"
LANGUAGE = 54


def connection():
    ctx = ssl.create_default_context(cafile="/judge/ca.crt")
    ctx.load_cert_chain("/judge/client.crt", "/judge/client.key")
    return httpx.Client(base_url=URL, verify=ctx, trust_env=False, timeout=5)


def read_result(client, path):
    """Bounded retry for idempotent reads only. Never repeat batch delivery."""
    for delay in (0.15, 0.4, None):
        try:
            return client.get(path).raise_for_status().json()
        except (httpx.ConnectError, httpx.ReadError, httpx.RemoteProtocolError) as exc:
            if delay is None or isinstance(exc.__cause__, ssl.SSLCertVerificationError):
                raise
            time.sleep(delay)


def check_profile():
    with connection() as client:
        rows = read_result(client, "/languages")
    if rows != [dict(id=LANGUAGE, name="C++17 (isolated)", profile="cl-cpp17-v1")]:
        raise ValueError("Unverified C++17 profile")


def batch(job, cases, persist, pulse):
    from problem import stdin

    with connection() as client:
        if not job.receipts:
            submissions = [
                dict(
                    source_code=job.source,
                    stdin=stdin(a, t),
                    language_id=LANGUAGE,
                    cpu_time_limit=2,
                    wall_time_limit=5,
                    memory_limit=262144,
                    max_file_size=64,
                    enable_network=False,
                )
                for a, t, _ in cases
            ]
            # Persist intent before delivery. Never resubmit after a lost acknowledgement.
            job.receipts = {"pending": None}
            persist(job, receipts=job.receipts, available=time.time() + 90)
            response = client.post(
                "/submissions/batch", json=dict(submissions=submissions)
            )
            if response.status_code == 429:
                job.receipts = {}
                persist(job, receipts={})
            receipts = response.raise_for_status().json()
            job.receipts = {str(i): r["token"] for i, r in enumerate(receipts)}
            persist(job, receipts=job.receipts)
        if len(job.receipts) != len(cases) or None in job.receipts.values():
            raise ValueError("Unknown delivery")
        answers = []
        deadline = time.monotonic() + 70
        for i in range(len(cases)):
            token = job.receipts[str(i)]
            if not re.fullmatch("[a-f0-9]{48}", token):
                raise ValueError("Invalid receipt")
            while True:
                if time.monotonic() > deadline:
                    raise TimeoutError()
                row = read_result(client, "/submissions/" + token)
                pulse()
                code = row["status"]["id"]
                if code not in (1, 2):
                    break
                time.sleep(0.25)
            if code == 3:
                answers.append((None, row["stdout"]))
                continue
            error = {
                5: "time_limit",
                6: "compile_error",
                11: "runtime_error",
                15: "memory_limit",
                16: "output_limit",
                17: "compile_limit",
            }.get(code)
            if not error:
                raise ValueError("Runner infrastructure failure")
            answers.append((error, row["compile_output"][:400] if code == 6 else ""))
            break
        return answers
