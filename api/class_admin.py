"""Local administrator only. Never print invitations or training records."""

import argparse
import json
import os
import re
import time
from pathlib import Path
from sqlalchemy import select
from cohort import ROLES, issue, withdraw, audit, eligible, stage
from class_models import Member
from store import Session

ROOT = Path(__file__).resolve().parents[1] / "private"


def export_rows(s, cohort):
    rows = []
    for win in s.scalars(eligible(s, cohort).with_for_update()):
        if stage(win) not in ("agreed", "resolved"):
            continue
        m = s.get(Member, win.member)
        rows.append(
            dict(
                learner_key=win.id,
                collection="class-v1",
                split=m.split,
                cutoff=win.cutoff,
                consent=True,
                origin="reviewed-cpp",
                rubric="indices-v1",
                tasks=win.packet,
                reviews=win.votes,
                adjudicated_label=win.decision["label"] if win.decision else None,
            )
        )
    return rows


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "action", choices=["invite", "revoke", "export", "status", "validate"]
    )
    parser.add_argument("cohort")
    parser.add_argument("alias", nargs="?")
    parser.add_argument("--role", choices=ROLES)
    parser.add_argument("--split", choices=["dev", "final"])
    parser.add_argument("--review-after", type=int, choices=[2, 3], default=2)
    args = parser.parse_args()
    if not all(
        re.fullmatch("[A-Za-z][A-Za-z0-9_]{0,39}", x or "")
        for x in (
            [args.cohort] if args.action == "status" else [args.cohort, args.alias]
        )
    ):
        parser.error("Use short pseudonyms beginning with a letter")
    with Session.begin() as s:
        if args.action == "invite":
            if not args.role or (args.role == "student") != bool(args.split):
                parser.error("Specify role and a split for students only")
            key = issue(
                s, args.cohort, args.alias, args.role, args.split, args.review_after
            )
            folder = ROOT / "invitations"
            folder.mkdir(exist_ok=True, parents=True)
            path = folder / f"{args.cohort}-{args.alias}.txt"
            fd = os.open(
                path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600
            )
            with os.fdopen(fd, "w") as f:
                os.fchmod(fd, 0o600)
                f.write(key)
            print("Single-use invitation saved to", path)
        elif args.action == "revoke":
            m = s.scalar(
                select(Member)
                .filter_by(cohort=args.cohort, alias=args.alias)
                .with_for_update()
            )
            if not m:
                parser.error("Unknown member")
            withdraw(s, m)
            m.invitation = m.session = None
            m.revoked = time.time()
            audit(s, m, "revoke")
        elif args.action == "status":
            from collections import Counter

            print(dict(Counter(stage(x) for x in s.scalars(eligible(s, args.cohort)))))
        elif args.action == "validate":
            folder = ROOT / "reviewed" / args.alias
            saved = [
                json.loads(line)
                for line in (folder / "windows.jsonl").read_text().splitlines()
            ]
            active = {row["learner_key"]: row for row in export_rows(s, args.cohort)}
            if (
                len(saved) < 5
                or len({r["learner_key"] for r in saved}) != len(saved)
                or any(active.get(r["learner_key"]) != r for r in saved)
            ):
                parser.error("Consent or evidence changed. Export a fresh release.")
        else:
            rows = export_rows(s, args.cohort)
            if len(rows) < 5:
                parser.error("Fewer than five completed eligible reviews")
            folder = ROOT / "reviewed" / args.alias
            folder.mkdir(parents=True, exist_ok=False)
            (folder / "cohort.txt").write_text(args.cohort)
            with (folder / "windows.jsonl").open("x") as f:
                for row in rows:
                    f.write(json.dumps(row) + "\n")
            print("Saved", len(rows), "independently labelled windows")


if __name__ == "__main__":
    main()
