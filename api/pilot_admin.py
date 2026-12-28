"""Operator-only, invoked over Docker exec. Tokens go to a private file via pipe."""

import argparse, secrets, time, sys
from sqlalchemy import select, update
from store import PILOT, Session
from class_models import Member, Family, Study
import study
from cohort import audit, digest, issue, withdraw, ROLES


def main():
    if not PILOT or sys.stdout.isatty():
        sys.exit("Use the pilot operator script.")
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["invite", "reset", "revoke"])
    p.add_argument("cohort")
    p.add_argument("alias")
    p.add_argument("--role", choices=ROLES)
    p.add_argument("--split", choices=["dev", "final"])
    p.add_argument("--review-after", type=int, choices=[2, 3], default=2)
    args = p.parse_args()
    import re

    if not all(
        re.fullmatch("[A-Za-z][A-Za-z0-9_]{0,39}", x) for x in (args.cohort, args.alias)
    ):
        p.error("Invalid class or alias")
    code = ""
    with Session.begin() as s:
        m = s.scalar(
            select(Member)
            .filter_by(cohort=args.cohort, alias=args.alias)
            .with_for_update()
        )
        plan = s.get(Study, args.cohort)
        if plan and args.action == "invite":
            try:
                args.role, args.split = study.allowed(plan, args.alias)
            except ValueError as exc:
                p.error(str(exc))
            args.review_after = 3
        if (
            plan
            and args.action == "reset"
            and not study.collecting(plan)
            and (not m or not m.password_hash)
        ):
            p.error("Cannot activate a closed study slot.")
        if (
            not study.enrollment_open()
            and args.action in ("invite", "reset")
            and (args.role == "student" or (m and m.role == "student"))
        ):
            p.error("Student enrollment is closed.")
        if args.action == "invite":
            if (
                not args.role
                or (args.role == "student") != bool(args.split)
                or (m and (m.password_hash or m.revoked))
            ):
                p.error("Check role, student split and unused alias")
            code = issue(
                s, args.cohort, args.alias, args.role, args.split, args.review_after
            )
        else:
            if not m or m.revoked:
                p.error("Unknown or revoked membership")
            s.execute(
                update(Family).where(Family.member == m.id).values(revoked=time.time())
            )
            m.password_hash = m.invitation = None
            if args.action == "reset":
                code = secrets.token_urlsafe(32)
                m.invitation = digest(code)
                m.expires = time.time() + 1800
            else:
                withdraw(s, m)
                m.revoked = time.time()
            audit(s, m, args.action)
    sys.stdout.write(code)


if __name__ == "__main__":
    main()
