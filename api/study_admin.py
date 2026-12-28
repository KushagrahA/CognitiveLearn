"""Operator only. No web route. Private records travel via a local pipe."""

import json, sys, time
from collections import Counter
from sqlalchemy import select
from class_models import Study, Member, Window
from class_admin import export_rows
from cohort import stage, eligible, rows_since, audit, LABELS
from store import Session, PILOT, Workspace
from study import reserve, collecting, direct, VERSION, TASKS


def summarized(n):
    return "<5" if 0 < n < 5 else n


def summary(s, plan):
    members = list(
        s.scalars(select(Member).filter_by(cohort=plan.cohort, revoked=None))
    )
    students = [m for m in members if m.role == "student"]
    windows = list(s.scalars(eligible(s, plan.cohort)))
    counts = Counter(stage(w) if len(w.votes) != 1 else "one_review" for w in windows)
    completed = [w for w in windows if len(w.votes) == 2]
    partitions = Counter()
    labels = Counter()
    for w in completed:
        if stage(w) not in ("agreed", "resolved"):
            continue
        split = s.get(Member, w.member).split
        partitions[split] += 1
        if split == "dev":
            labels[(w.decision or w.votes[0])["label"]] += 1
    return dict(
        reviewed={k: summarized(partitions[k]) for k in ("dev", "final")},
        development_labels={k: summarized(labels[k]) for k in LABELS}
        if partitions["dev"] >= 5
        else None,
        minimum_training_support=partitions["final"] >= 5
        and all(labels[k] >= 2 for k in LABELS),
        cohort=plan.cohort,
        state="open" if collecting(plan) else ("closed" if plan.opened else "prepared"),
        reserved=dict(
            Counter(v[1] for v in plan.allocation.values() if v[0] == "student")
        ),
        activated=summarized(sum(bool(m.workspace) for m in students)),
        consented=summarized(sum(bool(m.research) for m in students)),
        progress={
            k: summarized(counts[k])
            for k in ("open", "one_review", "agreed", "disputed", "resolved")
        },
        agreement=round(
            sum(w.votes[0]["label"] == w.votes[1]["label"] for w in completed)
            / len(completed),
            3,
        )
        if len(completed) >= 5
        else None,
        paired=summarized(len(completed)),
        ready_for_export=counts["agreed"] + counts["resolved"] >= 5
        and collecting(plan),
    )


def release(s, plan):
    if not collecting(plan):
        raise ValueError("Study is closed.")
    rows = export_rows(s, plan.cohort)
    if len(rows) < 5:
        raise ValueError("Fewer than five completed eligible histories.")
    staff = {
        m.id: m.role
        for m in s.scalars(select(Member).filter_by(cohort=plan.cohort, revoked=None))
    }
    for row in rows:
        w = s.get(Window, row["learner_key"])
        m = s.get(Member, w.member)
        pair = {v["reviewer"] for v in w.votes}
        if (
            plan.allocation.get(m.alias) != ["student", m.split]
            or not m.research
            or m.research < plan.opened
            or len(pair) != 2
            or any(staff.get(r) != "reviewer" for r in pair)
            or (w.decision and staff.get(w.decision["reviewer"]) != "adjudicator")
            or {t["slug"] for t in w.packet} != set(TASKS)
        ):
            raise ValueError("Review provenance changed. Reconcile the release.")
        row["collection"] = "pilot-v1"
        # The trainer needs stable, distinct reviewers. Avoid exporting account identifiers.
        from cohort import digest

        def pseudonym(value):
            return digest(plan.cohort + "|" + value)

        row["learner_key"] = pseudonym(m.id)
        row["protocol"] = VERSION
        # Keep the evidence required by the trainer, not free text, aliases or workflow metadata.
        row["reviews"] = [
            {k: v[k] for k in ("reviewer", "label", "evidence", "secondary")}
            for v in w.votes
        ]
        row["tasks"] = [
            {
                k: t[k]
                for k in (
                    "slug",
                    "ids",
                    "last_at",
                    "solved",
                    "tags",
                    "hints",
                    "runtime",
                    "compile",
                    "review",
                    "review_at",
                )
            }
            for t in w.packet
        ]
        for review in row["reviews"]:
            review["reviewer"] = pseudonym(review["reviewer"])
    return sorted(rows, key=lambda r: r["learner_key"])


def complexity(s, plan, key=None, decision=None):
    if not collecting(plan):
        raise ValueError("Study is closed.")
    queue = []
    for m in s.scalars(
        select(Member)
        .filter_by(cohort=plan.cohort, role="student", revoked=None)
        .where(Member.complexity_since.is_not(None), Member.research.is_not(None))
    ):
        if not m.workspace:
            continue
        if key:
            s.get(Workspace, m.workspace, with_for_update=True)
            s.refresh(m, with_for_update=True)
        if (
            m.revoked
            or not m.research
            or not m.complexity_since
            or s.scalar(select(Window.id).filter_by(member=m.id))
        ):
            continue
        seen = set()
        for j, f in direct(rows_since(s, m, m.research, time.time())):
            if j.result["verdict"] != "accepted" or j.version in seen:
                continue
            seen.add(j.version)
            if f.review or j.created < m.complexity_since or not j.source:
                continue
            if not key:
                queue.append([j.id, j.version])
            elif j.id == key:
                if decision is None:
                    audit(s, m, "complexity-view:" + key)
                    return dict(version=j.version, source=j.source)
                if decision not in ("linear", "nlogn", "quadratic"):
                    raise ValueError("Use a supported complexity.")
                f.review = dict(
                    at=time.time(),
                    reviewer="study-operator",
                    complexity=decision,
                    matches=decision == "linear",
                )
                audit(s, m, "complexity-rated:" + key)
                return {"recorded": True}
    if key:
        raise ValueError("No eligible solution. Recheck permission and cutoff.")
    return queue


def action(s, args):
    op, cohort = args["operation"], args["cohort"]
    if op == "prepare":
        return summary(s, reserve(s, cohort, args["size"], args["final"]))
    plan = s.get(Study, cohort, with_for_update=True)
    if not plan:
        raise ValueError("Unknown study.")
    if op == "open":
        from study import enrollment_open

        if not enrollment_open():
            raise ValueError("Student enrollment is closed.")
        if (
            plan.opened
            or not args.get("confirmed")
            or not 1 <= args["days"] <= 180
            or not 35 <= len(args["terms"]) <= 1500
            or not 3 <= len(args["reference"]) <= 128
        ):
            raise ValueError(
                "Confirm approval, access and retention terms before opening."
            )
        plan.opened = time.time()
        plan.deadline = plan.opened + args["days"] * 86400
        plan.reference = args["reference"]
        plan.terms = args["terms"]
    elif op == "close":
        if not collecting(plan):
            raise ValueError("Study is not open.")
        plan.deadline = time.time()
    elif op == "complexity":
        return complexity(s, plan, args.get("key"), args.get("decision"))
    elif op == "export":
        return release(s, plan)
    elif op != "status":
        raise ValueError("Unknown operation.")
    return summary(s, plan)


if __name__ == "__main__":
    if not PILOT or sys.stdout.isatty():
        sys.exit("Use infra/study.")
    try:
        with Session.begin() as s:
            data = action(s, json.load(sys.stdin))
        print(json.dumps(data))
    except ValueError as e:
        sys.exit(str(e))
