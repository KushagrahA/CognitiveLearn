"""Offline, explicitly enrolled pilot only. No HTTP export endpoint."""

import argparse
import json
import os
import time
from pathlib import Path
from store import Session, Learning
from class_models import Member
from sqlalchemy import select
from learning import evidence, aggregate


def build(s, entry):
    if entry["research_consent"] is not True or entry["split"] not in ("dev", "final"):
        raise ValueError("Confirm separate research consent and split")
    if s.scalar(select(Member.id).filter_by(workspace=entry["workspace"])):
        raise ValueError("Class participants must use class_admin export")
    state = s.get(Learning, entry["workspace"])
    if not state:
        return None
    cutoff = entry["cutoff"]
    if not state.since <= cutoff <= time.time():
        raise ValueError("Outside current consent window")
    rows = evidence(s, state.workspace, cutoff)
    profile = aggregate(rows, cutoff)
    if len(profile["tasks"]) < 2:
        return None
    lookup = {j.id: (j, f) for j, f in rows}
    for t in profile["tasks"]:
        attempts = [lookup[i] for i in t["ids"]]
        t["last_at"] = attempts[-1][1].completed
        t["runtime"] = sum(j.result["verdict"] == "runtime_error" for j, f in attempts)
        t["review_at"] = (
            attempts[-1][1].review["at"] if t["review"] is not None else None
        )
        t["ids"] = [f"{t['slug']}-{i + 1}" for i in range(len(attempts))]
        t["outcomes"] = [j.result["verdict"] for j, f in attempts]
    return dict(
        learner_key=entry["learner_key"],
        split=entry["split"],
        cutoff=cutoff,
        consent=True,
        origin="reviewed-cpp",
        rubric="indices-v1",
        tasks=profile["tasks"],
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("version")
    parser.add_argument("action", choices=("prepare", "merge"))
    args = parser.parse_args()
    if not args.version.isidentifier():
        parser.error("Invalid version")
    os.umask(0o077)
    folder = Path(__file__).resolve().parents[1] / "private" / "reviewed" / args.version
    roster = folder / "roster.json"
    if not roster.exists():
        parser.error("No separately consented research roster")
    entries = json.loads(roster.read_text())
    if len({r["workspace"] for r in entries}) != len(entries) or len(
        {r["learner_key"] for r in entries}
    ) != len(entries):
        raise ValueError("Use one window and unique pseudonym per learner per release")
    with Session() as s:
        windows = {str(i): row for i, e in enumerate(entries) if (row := build(s, e))}
    if len(windows) < 5:
        parser.error("Fewer than five eligible decision windows")
    draft = {
        k: {
            "tasks": [
                {
                    key: t[key]
                    for key in ("slug", "ids", "outcomes", "tags", "hints", "review")
                }
                for t in v["tasks"]
            ],
            "reviewer": "",
            "label": "",
            "evidence": [],
            "secondary": [],
        }
        for k, v in windows.items()
    }
    if args.action == "prepare":
        for name in ("a", "b"):
            with (folder / f"review-{name}.json").open("x") as f:
                json.dump(draft, f, indent=2)
        return
    for name in ("a", "b"):
        responses = json.loads((folder / f"review-{name}.json").read_text())
        for k, v in windows.items():
            response = responses[k]
            if response.pop("tasks") != draft[k]["tasks"]:
                raise ValueError("Evidence changed")
            v.setdefault("reviews", []).append(response)
    resolutions = folder / "adjudicated.json"
    if resolutions.exists():
        for k, label in json.loads(resolutions.read_text()).items():
            windows[k]["adjudicated_label"] = label
    with (folder / "windows.jsonl").open("x") as f:
        for v in windows.values():
            f.write(json.dumps(v) + "\n")


if __name__ == "__main__":
    main()
