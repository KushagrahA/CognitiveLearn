"""Offline training on independently reviewed, consented C++ histories only."""

import argparse
import subprocess
import json
import os
from collections import Counter
from pathlib import Path
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from skops.io import dump

ROOT = Path(__file__).resolve().parents[1]
LABELS = ["boundary", "implementation", "index_reuse", "optimisation", "no_pattern"]
COLUMNS = [
    "first_pass_rate",
    "mean_submits",
    "compile_error_rate",
    "hint_share",
    "recovery_rate",
    "boundary_count",
    "self_pair_count",
    "reviewed_slow_count",
]
RUBRIC = "indices-v1"


def features(tasks):
    if len(tasks) < 2:
        return None
    attempted = len(tasks)
    submitted = sum(len(t["ids"]) for t in tasks)
    failed = [t for t in tasks if len(t["ids"]) > 1 or not t["solved"]]
    reviews = [t["review"] for t in tasks if t["review"] is not None]
    counts = {
        tag: sum(tag in t["tags"] for t in tasks)
        for tag in ("invalid_index", "self_pair")
    }
    x = [
        1 - len(failed) / attempted,
        submitted / attempted,
        sum(t["compile"] for t in tasks) / submitted,
        sum(t["hints"] for t in tasks) / attempted,
        sum(t["solved"] for t in failed) / len(failed) if failed else None,
        counts["invalid_index"],
        counts["self_pair"],
        reviews.count(False) if reviews else None,
    ]
    candidates = []
    for tag, label in [("invalid_index", "boundary"), ("self_pair", "index_reuse")]:
        if counts[tag] >= 2:
            unresolved = sum(tag in t["tags"] and not t["solved"] for t in tasks)
            candidates.append((unresolved, counts[tag], label))
    baseline = "no_pattern"
    if candidates:
        baseline = max(candidates)[2]
    elif sum(bool(t["compile"] or t.get("runtime")) for t in tasks) >= 2:
        baseline = "implementation"
    elif reviews.count(False) >= 2:
        baseline = "optimisation"
    return x, baseline


def prepare(rows):
    out = []
    seen = set()
    for row in rows:
        if (
            row["consent"] is not True
            or row["origin"] != "reviewed-cpp"
            or row["rubric"] != RUBRIC
        ):
            raise ValueError("Ineligible consent, source or rubric")
        if row["split"] not in ("dev", "final") or not row["learner_key"]:
            raise ValueError("Invalid split or learner")
        key = (row["learner_key"], row["cutoff"])
        if key in seen:
            raise ValueError("Duplicate decision window")
        seen.add(key)
        tasks = row["tasks"]
        if len(set(t["slug"] for t in tasks)) != len(tasks):
            raise ValueError("Repeated task")
        for task in tasks:
            if (
                not task["ids"]
                or type(task["hints"]) is not bool
                or type(task["solved"]) is not bool
            ):
                raise ValueError("Incomplete attempts")
            if task["review"] is not None and (
                type(task["review"]) is not bool or task["review_at"] > row["cutoff"]
            ):
                raise ValueError("Invalid or late review")
            if task["last_at"] > row["cutoff"]:
                raise ValueError("Future evidence")
        pair = features(tasks)
        if pair is None:
            continue
        a, b = row["reviews"]
        if not a["reviewer"] or not b["reviewer"] or a["reviewer"] == b["reviewer"]:
            raise ValueError("Two independent reviewers required")
        permitted = {i for t in tasks for i in t["ids"]}
        for r in (a, b):
            if (
                r["label"] not in LABELS
                or not r["evidence"]
                or not set(r["evidence"]) <= permitted
            ):
                raise ValueError("Unsupported review")
        agree = a["label"] == b["label"]
        y = a["label"] if agree else row.get("adjudicated_label")
        if y not in LABELS:
            raise ValueError("Adjudicate conflicting labels before training")
        out.append((row["split"], row["learner_key"], *pair, y, agree))
    return out


def report(y, pred):
    return {
        "report": classification_report(
            y, pred, labels=LABELS, output_dict=True, zero_division=0
        ),
        "matrix": confusion_matrix(y, pred, labels=LABELS).tolist(),
    }


def fit(rows):
    data = prepare(rows)
    dev = [r for r in data if r[0] == "dev"]
    test = [r for r in data if r[0] == "final"]
    groups = np.array([r[1] for r in dev])
    held = {r[1] for r in test}
    if any(r.get("collection") == "pilot-v1" for r in rows) and len(held) < 5:
        raise ValueError("Need at least five separately reserved final learners")
    if held.intersection(groups):
        raise ValueError("Learner appears in both partitions")
    if len(set(groups)) < 5 or not held:
        raise ValueError("Need five development learners plus separate final learners")
    X = np.array([r[2] for r in dev], dtype=float)
    y = np.array([r[4] for r in dev])
    if set(y) != set(LABELS):
        raise ValueError("Missing rubric classes")
    folds = list(GroupKFold(n_splits=5).split(X, y, groups))
    for train, valid in folds:
        if set(groups[train]) & set(groups[valid]) or set(y[train]) != set(y):
            raise ValueError("Insufficient grouped class support")
    model = make_pipeline(
        SimpleImputer(strategy="median", add_indicator=True, keep_empty_features=True),
        RandomForestClassifier(
            n_estimators=200,
            min_samples_leaf=3,
            class_weight="balanced",
            random_state=17,
        ),
    )
    pred = cross_val_predict(model, X, y, cv=folds)
    model.fit(X, y)
    truth = [r[4] for r in test]
    final = model.predict(np.array([r[2] for r in test], dtype=float))
    audit = {
        "labels": LABELS,
        "features": COLUMNS,
        "rubric": RUBRIC,
        "cutoff": max(r["cutoff"] for r in rows),
        "dev_learners": len(set(groups)),
        "held_learners": len(held),
        "dev_rows": len(dev),
        "held_rows": len(test),
        "agreement": sum(r[-1] for r in data) / len(data),
        "counts": dict(Counter(r[4] for r in data)),
        "coverage": {
            k: sum(r[0] == k for r in data) / sum(r["split"] == k for r in rows)
            for k in ("dev", "final")
        },
        "development": report(y, pred),
        "held_model": report(truth, final),
        "held_rules": report(truth, [r[3] for r in test]),
    }
    return model, audit


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("version")
    version = parser.parse_args().version
    if not version.isidentifier():
        parser.error("Use a dataset identifier")
    os.umask(0o077)
    folder = ROOT / "private" / "reviewed" / version
    source = folder / "windows.jsonl"
    if not source.exists():
        parser.error("No reviewed C++ windows available for this version")
    dest = folder / "evaluation"
    if dest.exists():
        parser.error("Final evaluation already exists")
    raw = source.read_bytes()
    rows = [json.loads(line) for line in raw.splitlines()]
    marker = folder / "cohort.txt"
    pilot = folder / "pilot.txt"

    def validate_pilot():
        subprocess.run(
            [str(ROOT / "infra/study"), "validate", pilot.read_text().strip(), version],
            check=True,
        )
        if source.read_bytes() != raw:
            parser.error("Pilot evidence changed during validation")

    if pilot.exists() or any(r.get("collection") == "pilot-v1" for r in rows):
        validate_pilot()
    elif marker.exists() or any(r.get("collection") == "class-v1" for r in rows):
        cohort = marker.read_text().strip()
        subprocess.run(
            [
                str(ROOT / "api/local.sh"),
                "python",
                "class_admin.py",
                "validate",
                cohort,
                version,
            ],
            check=True,
        )
        if source.read_bytes() != raw:
            parser.error("Dataset changed during validation")
    model, audit = fit(rows)
    if any(r.get("collection") == "pilot-v1" for r in rows):
        validate_pilot()
    dest.mkdir()
    dump(model, dest / "forest.skops")
    (dest / "report.json").write_text(
        json.dumps(
            dict(
                audit,
                dataset=version,
                mode="shadow",
                dependencies=(ROOT / "research/dsa.lock").read_text(),
            ),
            indent=2,
        )
    )
    print("Shadow evaluation saved locally")
