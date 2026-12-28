"""Run author fixtures only, using the same verified isolated compiler as local practice."""

from pathlib import Path
import random, sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
import bank, problem, sandbox
from verify_runner import verify


def extra(k, r):
    for _ in range(15):
        n = r.randint(2, 9)
        a = [r.randint(0, 7) for i in range(n)]
        if k in (
            "A01",
            "A02",
            "A03",
            "A07",
            "B06",
            "K02",
            "K05",
            "A06",
            "K06",
            "K01",
            "K07",
            "Q01",
            "Q07",
            "Q05",
            "L01",
            "L04",
            "L08",
            "D03",
            "D04",
            "D08",
        ):
            yield bank.series([a])[0]
        elif k in (
            "B02",
            "B04",
            "B07",
            "B08",
            "L02",
            "L03",
            "L07",
            "B01",
            "Q02",
            "Q03",
            "R01",
            "Q04",
            "Q08",
            "L06",
            "Q06",
        ):
            if k.startswith("B") and k != "B01":
                a.sort()
            yield f"{n} {r.randint(1, n)} " + bank.tokens(a)
        elif k.startswith("S") or k in ("D06", "R03", "R05"):

            def word():
                return "".join(r.choices("aaaAbc", k=r.randint(1, 5)))

            yield word() + (" " + word() if k in ("S04", "S06", "S08", "D06") else "")
        elif k.startswith("G"):
            n = min(5, n)
            edges = [(i, j) for i in range(n) for j in range(i) if r.randrange(2)]
            yield (
                f"{n} {len(edges)} "
                + (
                    f"0 {n - 1} "
                    if k in ("G03", "G04", "G08")
                    else "0 "
                    if k == "G07"
                    else ""
                )
                + " ".join(f"{i} {j}" for i, j in edges)
            )
        elif k.startswith("T"):
            yield bank.series([a])[0]
        elif k in ("D01", "D02", "D07", "R02", "R07"):
            yield str(r.randrange(32))
        elif k == "D05":
            yield f"{n} {r.randrange(30)} " + bank.tokens([x + 1 for x in a])
        elif k == "B03":
            yield bank.series([sorted(a[:-1]) + a[-1:]])[0]
        elif k == "B05":
            yield f"{n} " + " ".join(f"{x} {x + r.randrange(3)}" for x in a)
        elif k == "L05":
            yield bank.series([a])[0] + f" {r.randrange(-1, n)}"
        elif k == "R04":
            yield str(r.randrange(6))
        elif k == "R08":
            yield f"{n} {r.randrange(n + 1)}"
        elif k == "R06":
            yield str(r.randrange(1, 7))
        elif k in ("K03", "K04", "K08"):
            yield "".join(
                r.choices({"K03": "()", "K04": "[]{}()", "K08": "aAbBcC"}[k], k=n)
            )
        else:
            raise ValueError(k)


def fixtures(slug, r):
    k = bank.META[slug]["code"]
    for v, t, e in problem.TASKS[slug][-1]:
        yield v, t, e
    for v, t in problem.private_cases(slug):
        yield v, t, None
    if slug in problem.NEW:
        for v in extra(k, r):
            bank.validate_input(k, v)
            yield v, str(bank.reference(k, v)), None
    else:
        for i in range(60):
            v = [r.randint(0 if k == "A08" else -9, 9) for _ in range(i % 13)]
            t = r.randrange(21)
            if len(v) > 1 and i % 2:
                t = abs(v[0] - v[-1]) if k == "A05" else v[0] + v[-1]
            yield v, t, None


def verify_all(probes=None):
    compiler, runtime = verify()
    err, binary = sandbox.compile_source(
        compiler, Path(__file__).with_name("bank_reference.cpp").read_text()
    )
    if err:
        raise RuntimeError(err)
    counts = {}
    rows = []
    for slug, m in bank.META.items():
        k = m["code"]
        cases = list(fixtures(slug, random.Random("903-" + k)))
        if probes:
            cases.extend(probes[k])
        counts[k] = len(cases)
        for v, t, e in cases:
            rows.append(
                (slug, k + " " + " ".join(problem.stdin(v, t).split()), v, t, e)
            )
    for offset in range(0, len(rows), 60):
        chunk = rows[offset : offset + 60]
        err, out = sandbox.run_case(
            runtime, binary, "".join(row[1] + "\n" for row in chunk)
        )
        if err:
            raise RuntimeError(err, offset)
        for i, ((slug, _, v, t, e), actual) in enumerate(
            zip(chunk, out.splitlines(), strict=True)
        ):
            rule = problem.TASKS[slug][2]
            if problem.check(v, t, actual, rule) != "accepted" or (
                e is not None and problem.check(v, t, e, rule) != "accepted"
            ):
                raise ValueError(slug, offset + i)
            if slug not in problem.NEW and (actual == "NONE") != (
                not problem.exists(v, t, rule)
            ):
                raise ValueError(slug, "pair existence")
    print("C++17 cross-check passed", len(rows), "cases across", len(counts), "tasks")
    return counts


if __name__ == "__main__":
    verify_all()
