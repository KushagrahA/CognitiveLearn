"""Staff-only v1 audit. Never connect to a classroom or emit hidden data."""

import os, json, argparse
from types import SimpleNamespace
from unittest.mock import patch
from collections import defaultdict, Counter
from verify_bank import ROOT, verify_all, bank, problem

os.environ.update(APP_ENV="test", DATABASE_URL="sqlite://", JUDGE_MODE="fake")
import editorial, worker, pathways
from bank_manifest import manifest

HERE = ROOT / "tests"
# Skill demand, independent of slot number. E = one traversal/base operation,
# M = coordinating states, H = interacting invariants or combinatorial search.
RUBRIC = {
    "Easy": "A01 A02 A03 A07 S01 S02 S03 S07 L01 L02 L03 L07 K01 K02 K03 K07 T01 T02 T03 T07 B01 B03 Q01 Q02 Q03 Q07 R01 R02 R03 R07 G01 G02 D01 D02 D07",
    "Medium": "A04 A05 A08 S04 S05 S08 L04 L05 L08 K04 K05 K08 T04 T05 T08 B02 B04 B05 B07 B08 Q04 Q05 Q08 R04 R05 R08 G03 G04 G05 G07 G08 D03 D04 D05 D08",
    "Hard": "A06 S06 L06 K06 T06 B06 Q06 R06 G06 D06",
}


def require(ok, *why):
    if not ok:
        raise ValueError(*why)


def replay(slug, replacements, expected_tag):
    # Controlled output replay, never execute submissions or use live queues.
    job = SimpleNamespace(
        mode="remote",
        kind="submit",
        source="fixture",
        version=slug + "-v1",
        result={"verdict": "wrong_answer"},
        tag=expected_tag,
    )
    rule = problem.TASKS[slug][2]

    def answer(source, a, t):
        key = " ".join(problem.stdin(a, t).split())
        if key in replacements:
            return replacements[key]
        return t if slug in problem.NEW else editorial.solve_pair(a, t, rule)

    import remote_judge

    def batch(j, cases, *_):
        return [(None, answer(None, a, t)) for a, t, _ in cases]

    if slug in problem.NEW and expected_tag in bank.SIGNALS:
        expected_tag = "suite2:" + expected_tag
        job.tag = expected_tag
    with (
        patch.object(worker, "PILOT", True),
        patch.object(remote_judge, "batch", batch),
    ):
        verdict, tag = worker.grade(job)
    require(
        tag == expected_tag
        and verdict["verdict"] == ("wrong_answer" if replacements else "accepted"),
        slug,
        "worker",
    )
    sample_inputs = [problem.stdin(a, t) for a, t, _ in problem.TASKS[slug][-1]]
    require(
        [r["input"] for r in verdict["rows"]] == sample_inputs[: len(verdict["rows"])],
        slug,
        "hidden row",
    )
    if expected_tag and slug in problem.NEW:
        f = SimpleNamespace()
        pathways.process_new(None, None, f, job, slug)
        require(
            f.message.startswith("Trace a sample")
            if tag == "mismatch"
            else f.message
            == "Try this check. " + bank.SIGNALS[tag.removeprefix("suite2:")],
            slug,
            "feedback",
        )


def norm(v, t):
    return " ".join(problem.stdin(v, t).split())


def audit():
    snapshot = manifest()
    require(
        snapshot == json.loads((HERE / "bank-v1.json").read_text()),
        "Unreviewed bank changes",
    )
    levels = {k: l for l, keys in RUBRIC.items() for k in keys.split()}
    require(
        len(levels) == len(snapshot) == 80
        and sum(len(x.split()) for x in RUBRIC.values()) == 80,
        "Difficulty coverage",
    )
    slugs = {m["code"]: s for s, m in bank.META.items()}
    probes = defaultdict(list)
    results = {}
    totals = Counter()
    tags = set()
    for k, s in sorted(slugs.items()):
        m = bank.META[s]
        _, purpose, rule, _, examples = problem.TASKS[s]
        private = problem.private_cases(s)
        require(
            m["difficulty"]
            == ["Easy", "Medium", "Hard"]["EMH".index("EEEMMHEM"[int(k[-1]) - 1])],
            k,
            "slot",
        )
        require(
            purpose == {"7": "delayed", "8": "transfer"}.get(k[-1], "direct"),
            k,
            "purpose",
        )
        seen = {s}
        pre = m["pre"]
        while pre != "-":
            parent = slugs[pre]
            require(
                parent not in seen and problem.TASKS[parent][1] == "direct",
                k,
                "prerequisite",
            )
            if len(seen) == 1 and purpose != "direct":
                require(
                    all(
                        m[x] == bank.META[parent][x]
                        for x in ["difficulty", "topic", "skill"]
                    )
                    and levels[k] == levels[pre],
                    k,
                    "match",
                )
            seen.add(parent)
            pre = bank.META[parent]["pre"]
        replay(s, {}, None)
        for a, t in private:
            replay(
                s,
                {norm(a, t): "INVALID OUTPUT EXTRA"},
                "mismatch" if s in problem.NEW else "invalid_format",
            )
            totals["hidden mutations"] += 1
        public = {norm(a, t) for a, t, _ in examples}
        hidden = {norm(a, t) for a, t in private}
        require(
            len(hidden) == len(private)
            and len(public) == len(examples)
            and not public & hidden,
            k,
            "leak or duplicate",
        )
        collisions = 0
        for a, t in [(v, t) for v, t, _ in examples] + private:
            answer = t if s in problem.NEW else editorial.solve_pair(a, t, rule)
            require(problem.check(a, t, answer, rule) == "accepted", k, "positive")
            for bad in [answer + " junk", "", "x" * 65537]:
                require(problem.check(a, t, bad, rule) != "accepted", k, "negative")
                totals["invalid rejected"] += 1
            if s in problem.NEW:
                for naive in ["0", "1", "YES", "NO", "-1", "EMPTY"]:
                    if problem.check(a, t, naive, rule) in bank.SIGNALS:
                        collisions += 1
            else:
                for i in range(len(a)):
                    for j in range(len(a)):
                        valid = (
                            i != j
                            and (abs(a[i] - a[j]) if rule == "gap" else a[i] + a[j])
                            == t
                        )
                        require(
                            (problem.check(a, t, f"{i} {j}", rule) == "accepted")
                            == valid,
                            k,
                            "indices",
                        )
                        totals["index pairs"] += 1
        results[k] = dict(
            level=m["difficulty"],
            review=levels[k],
            hidden=len(hidden),
            public=len(public),
            signals=set(),
            counts=Counter(),
            collisions=collisions,
            extra=[],
        )
    for line in (HERE / "quality_cases.txt").read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        k, raw, right, wrong, tag, reason = line.split("|")
        s = slugs[k]
        row = results[k]
        a, t = editorial.parse(s, raw)
        rule = problem.TASKS[s][2]
        require(problem.check(a, t, right, rule) == "accepted", k, "key")
        actual = problem.check(a, t, wrong, rule)
        require(actual == ("mismatch" if tag == "-" else tag), k, reason, actual)
        if tag != "-":
            tags.add(tag)
            row["signals"].add(tag)
        location = "candidate"
        if raw in {norm(v, e) for v, e in problem.private_cases(s)}:
            location = "hidden"
        elif raw in {norm(v, e) for v, e, _ in problem.TASKS[s][-1]}:
            location = "public"
        else:
            row["extra"].append(raw)
        row["counts"][location] += 1
        if location != "candidate":
            replay(s, {raw: wrong}, actual)
        totals[location] += 1
        totals["generic" if tag == "-" else "specific"] += 1
        probes[k].append((a, t, right))
    require(set(bank.SIGNALS) <= tags, "missing signals", set(bank.SIGNALS) - tags)
    for k, row in results.items():
        require(
            row["counts"]["hidden"] + row["counts"]["public"] > 0,
            k,
            "no deployed witness",
        )
        s = slugs[k]
        doc = editorial.base(s)
        doc.update(reason="Offline quality review only.", extra=row["extra"])
        editorial.verify(s, doc)
    for s in ("two-sum", "pair-budget", "pair-difference"):
        rule = problem.TASKS[s][2]
        a = [1] * 99999 + [4]
        t = 3 if rule == "gap" else 5
        require(
            problem.check(a, t, "0 99999", rule) == "accepted"
            and problem.check(a, t, "NONE", rule) == "missing_pair"
            and problem.check(a, t + 1, "NONE", rule) == "accepted",
            s,
            "max size",
        )
    return results, probes, totals


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--checks-only",
        action="store_true",
        help="Static and replay checks only, without C++ or report generation",
    )
    args = parser.parse_args()
    rows, probes, totals = audit()
    print(totals)
    path = ROOT / "api" / "quality_baseline.json"
    digest = manifest()
    baseline = {
        k: dict(
            digest=digest[k]["sha256"],
            review=r["review"],
            signals=sorted(r["signals"]),
            hiddenProbes=r["counts"]["hidden"],
            publicProbes=r["counts"]["public"],
            collisions=r["collisions"],
        )
        for k, r in rows.items()
    }
    if args.checks_only:
        saved = json.loads(path.read_text())
        require(
            {
                k: {name: value for name, value in v.items() if name != "cpp"}
                for k, v in saved.items()
            }
            == baseline,
            "Stale quality baseline",
        )
        raise SystemExit(0)
    counts = verify_all(probes)
    for k in baseline:
        baseline[k]["cpp"] = counts[k]
    path.write_text(json.dumps(baseline, indent=2, sort_keys=True) + "\n")
    lines = [
        "# Staff quality matrix for version 1",
        "",
        "C++ totals include seeded inputs and replays of manually labelled cases. H, P and C count wrong-answer probes on hidden, public and proposed inputs. Cue names cover the probes only. A collision means a constant output also triggers a cue on at least one authored input. The last column flags ambiguous evidence, not measured student error.",
        "",
        "| ID | Plan | Skill review | C++ | Hidden inputs | H/P/C | Cues observed | Constant collisions |",
        "|---|---|---|---:|---:|---|---|---:|",
    ]
    for k, r in rows.items():
        checks = "/".join(
            str(r["counts"][x]) for x in ("hidden", "public", "candidate")
        )
        lines.append(
            f"| {k} | {r['level']} | {r['review']} | {counts[k]} | {r['hidden']} | {checks} | {', '.join(sorted(r['signals'])) or 'Generic'} | {r['collisions']} |"
        )
    (ROOT / "docs/BANK-QUALITY.md").write_text("\n".join(lines) + "\n")
