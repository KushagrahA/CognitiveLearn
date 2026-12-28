"""Inspect only metadata. Never evaluate student programs."""

import csv, hashlib, json
from collections import Counter, defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "private"
record = json.loads((root / "ufcg-record.json").read_text())
files = root / "raw"
for item in record["files"]:
    if item["key"] not in (
        "distribution_per_question.csv",
        "tst_questions.csv",
        "java_submissions.csv",
    ):
        raise ValueError("Unexpected dataset file")
    data = (files / item["key"]).read_bytes()
    if "md5:" + hashlib.md5(data).hexdigest() != item["checksum"]:
        raise ValueError("Dataset checksum mismatch")
with (files / "distribution_per_question.csv").open() as f:
    rows = csv.reader(f)
    next(rows)
    counts = {k: int(v) for k, v in rows}
with (files / "tst_questions.csv").open() as f:
    questions = {r["question"] for r in csv.DictReader(f, delimiter="~")}
attempts = {}
with (files / "java_submissions.csv").open() as f:
    for row in csv.DictReader(f):
        attempts[row["index"]] = (
            row["user"],
            row["activity"],
            row["timestamp"],
            row["result"].split(":")[0],
        )
by_task = Counter(x[1] for x in attempts.values())
groups = defaultdict(list)
for user, task, stamp, result in attempts.values():
    groups[user, task].append((stamp, result))
ordered = []
for group in groups.values():
    times = [float(t) for t, r in group if t and r != "empty"]
    if len(times) != len(group) or len(set(times)) != len(times):
        continue
    ordered.append([r for t, r in sorted(group, key=lambda x: float(x[0]))])
print(
    dict(
        source=record["doi"],
        rows=len(attempts),
        user_keys=len({x[0] for x in attempts.values()}),
        tasks=len(by_task),
        question_matches=len(set(by_task) & questions),
        count_mismatches=sum(counts.get(k) != v for k, v in by_task.items()),
        outcomes=dict(Counter(x[-1] for x in attempts.values())),
        missing_time=sum(not x[2] for x in attempts.values()),
        ordered_histories=len(ordered),
        retried=sum(len(x) > 1 for x in ordered),
        recovered=sum(x[0] == "fail" and "success" in x for x in ordered),
    )
)
