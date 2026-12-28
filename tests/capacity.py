"""Serial FIFO rehearsal with fixed, correct fixtures. No classroom accounts or DB."""

import json
import math
import time
from types import SimpleNamespace
from problem import FIX, SAMPLES, PRIVATE, check
from remote_judge import batch, check_profile


def p95(values):
    return round(sorted(values)[math.ceil(len(values) * 0.95) - 1], 3)


def wave(kind, size):
    cases = SAMPLES + ([(a, t, None) for a, t in PRIVATE] if kind == "submit" else [])
    arrived = time.monotonic()
    waits = []
    totals = []
    durations = []
    for _ in range(size):
        check_profile()
        start = time.monotonic()
        answers = batch(
            SimpleNamespace(source=FIX, receipts={}),
            cases,
            lambda *a, **kw: None,
            lambda: None,
        )
        if len(answers) != len(cases) or any(
            error or check(a, t, out) != "accepted"
            for (a, t, _), (error, out) in zip(cases, answers)
        ):
            raise RuntimeError("Fixture failed")
        end = time.monotonic()
        waits.append(start - arrived)
        totals.append(end - arrived)
        durations.append(end - start)
    return dict(
        kind=kind,
        completed=size,
        tests_per_job=len(cases),
        wait_p95_s=p95(waits),
        total_p95_s=p95(totals),
        service_p95_s=p95(durations),
        elapsed_s=round(totals[-1], 3),
        jobs_per_min=round(size * 60 / totals[-1], 2),
    )


if __name__ == "__main__":
    for kind in ("run", "submit"):
        try:
            print(json.dumps(wave(kind, 30)), flush=True)
        except Exception as exc:
            raise SystemExit(
                f"{kind} failed {type(exc).__name__} {getattr(getattr(exc, 'response', None), 'status_code', 0)}"
            ) from None
