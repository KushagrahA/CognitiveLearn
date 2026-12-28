"""Staff only. Verify the six ArraysLab proposals without changing any review state."""

import json, os, subprocess, sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
os.environ.update(APP_ENV="test", JUDGE_MODE="fake", DATABASE_URL="sqlite://")
import bank, editorial, problem
from bank_digest import manifest

REVISIONS = {"a02", "d03", "k04", "k07", "q07", "t02"}
FLAGGED = {"b02", "b07", "g03", "g07", "d03"}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sql(query):
    return subprocess.check_output(
        [
            "docker",
            "exec",
            "cognitive-pilot-db-1",
            "psql",
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-U",
            "postgres",
            "-d",
            "classroom",
            "-Atq",
            "-c",
            "BEGIN READ ONLY; " + query + "; COMMIT",
        ],
        text=True,
    ).strip()


def drafts():
    require(
        sql("select count(*) from attempts where status!='completed'") == "0",
        "Judge busy",
    )
    require(
        subprocess.check_output(
            [
                "docker",
                "exec",
                "cognitive-pilot-api-1",
                "printenv",
                "STUDENT_ENROLLMENT",
            ],
            text=True,
        ).strip()
        == "closed",
        "Check pilot configuration",
    )
    rows = json.loads(
        sql("""select json_agg(row_to_json(q)) from (
    select e.slug,e.payload,e.fingerprint from editions e join publications p
    on p.cohort=e.cohort and p.slug=e.slug
    where e.cohort='ArraysLab' and e.number=2 and e.phase='review' and e.reviewer is null
    and p.generation=3 and p.live is null and p.frozen=0) q""")
    )
    require({r["slug"] for r in rows} == REVISIONS, "Review set changed")
    additions = {}
    for row in rows:
        s = row["slug"]
        doc = row["payload"]
        original = editorial.base(s)
        expected = editorial.Document.model_validate(
            dict(original, reason=doc["reason"], extra=doc["extra"])
        ).model_dump()
        require(doc == expected and len(doc["extra"]) == 1, s + " unexpected edit")
        require(
            editorial.verify(s, doc) == row["fingerprint"], s + " stale fingerprint"
        )
        require(
            not {"extra", "private", "fingerprint"}
            & editorial.public(s, SimpleNamespace(payload=doc)).keys(),
            s + " exposed fields",
        )
        additions[s] = editorial.parse(s, doc["extra"][0])
        raw, key = additions[s]
        reviewed = (ROOT / "tests/quality_cases.txt").read_text().splitlines()
        require(
            any(
                line.startswith(f"{s.upper()}|{raw.strip()}|{key}|")
                for line in reviewed
            ),
            s + " proposal not in reviewed fixtures",
        )
    return additions


REMOTE = """
import json,sys,remote_judge
from types import SimpleNamespace
remote_judge.check_profile()
for key,src,inputs in json.load(sys.stdin):
    job=SimpleNamespace(source=src,receipts={})
    results=remote_judge.batch(job,[(v,None,None) for v in inputs],lambda *a,**k:None,lambda:None)
    if len(results)!=len(inputs) or any(err for err,out in results):
        raise RuntimeError(key+" runner error")
    print(json.dumps([key,[out for err,out in results]]),flush=True)
"""


def execute(groups):
    res = subprocess.run(
        ["docker", "exec", "-i", "cognitive-pilot-judge-1", "python", "-c", REMOTE],
        input=json.dumps(groups),
        capture_output=True,
        text=True,
        timeout=280,
    )
    if res.returncode:
        raise RuntimeError("Isolated runner failed. Check the profile before retrying.")
    return dict(json.loads(line) for line in res.stdout.splitlines())


def main():
    require(
        manifest() == json.loads((ROOT / "tests/bank-v1.json").read_text()),
        "v1 changed",
    )
    additions = drafts()
    # Compile only the pinned local starters. Never run code from an edition payload.
    jobs = []
    cases = {}
    ref = (ROOT / "tests/bank_reference.cpp").read_text()
    for s in sorted(REVISIONS | FLAGGED):
        if s in REVISIONS:
            jobs.append(("starter-" + s, problem.starter(s), [additions[s][0]]))
        cases[s] = (
            [(v, t) for v, t, _ in problem.TASKS[s][-1]]
            + problem.private_cases(s)
            + ([additions[s]] if s in additions else [])
        )
        k = bank.META[s]["code"]
        # Preserve actual case layout and pass the task ID separately.
        src = (
            ref[: ref.index("int main()")] + f'int main(){{cout << solve("{k}",cin);}}'
        )
        jobs.append((s, src, [v for v, t in cases[s]]))
    results = execute(jobs)
    for s, rows in cases.items():
        for (v, t), out in zip(rows, results[s], strict=True):
            require(
                problem.check(v, t, out, s) == "accepted", s + " reference disagreement"
            )
        print(s, len(rows), "passed", flush=True)
    require(drafts() == additions, "Review state changed")
    print("Checked", sum(map(len, cases.values())), "cases and six starters")


if __name__ == "__main__":
    main()
