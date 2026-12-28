"""Consent and sampling policy shared by the pilot API, worker and operator."""

import os, secrets
import time
from sqlalchemy import select
from class_models import Member, Study

TASKS = ("two-sum", "pair-difference", "pair-mean")
VERSION = "distinct-v1"


def enrollment_open():
    return os.getenv("STUDENT_ENROLLMENT") == "open"


def reserve(s, cohort, count, final):
    if not 15 <= count <= 300 or not 5 <= final <= count - 10:
        raise ValueError("Reserve at least 10 development and 5 final slots.")
    if s.get(Study, cohort) or s.scalar(select(Member.id).filter_by(cohort=cohort)):
        raise ValueError(
            "Choose a new study class. Existing classes cannot be imported."
        )
    splits = ["dev"] * (count - final) + ["final"] * final
    secrets.SystemRandom().shuffle(splits)
    allocation = {
        f"Student{i:03}": ["student", split] for i, split in enumerate(splits, 1)
    }
    for alias, role in [
        ("Instructor", "instructor"),
        ("ReaderA", "reviewer"),
        ("ReaderB", "reviewer"),
        ("Referee", "adjudicator"),
    ]:
        allocation[alias] = [role, None]
    plan = Study(cohort=cohort, allocation=allocation, created=time.time())
    s.add(plan)
    s.flush()
    return plan


def collecting(plan):
    return bool(plan and plan.opened and plan.opened <= time.time() < plan.deadline)


def direct(rows):
    return [
        (j, f)
        for j, f in rows
        if j.version in {slug + "-v1" for slug in TASKS}
        and j.kind == "submit"
        and j.mode == "remote"
        and j.status == "completed"
        and j.result["verdict"] not in ("infrastructure_error", "ungraded")
    ]


def allowed(plan, alias):
    if not collecting(plan) or alias not in plan.allocation:
        raise ValueError("Study closed or unknown slot.")
    return plan.allocation[alias]
