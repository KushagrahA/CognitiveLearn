"""Trusted local reviewer command. No student-facing complexity write endpoint."""

import argparse, time
from store import Session, Job, Feedback, Workspace


def review(attempt, reviewer, complexity):
    with Session.begin() as s:
        j = s.get(Job, attempt)
        if not j or not j.result or j.result["verdict"] != "accepted":
            raise ValueError("Expected accepted submission")
        s.get(Workspace, j.workspace, with_for_update=True)
        f = s.get(Feedback, attempt)
        if not f:
            raise ValueError("No consented evidence")
        f.review = dict(
            at=time.time(),
            reviewer=reviewer,
            complexity=complexity,
            matches=complexity == "linear",
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("attempt")
    p.add_argument("reviewer")
    p.add_argument("complexity", choices=["linear", "nlogn", "quadratic", "other"])
    review(**vars(p.parse_args()))
