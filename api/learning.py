"""Deterministic, consented evidence for the medium distinct-index skill."""

import time
import os
import local_tutor
from datetime import datetime, timezone
from collections import defaultdict
from sqlalchemy.exc import OperationalError
from sqlalchemy import select
from store import Assignment, Feedback, Job, Practice, Learning, Workspace, Session, uid
from problem import TASKS, ORIGINAL, NEW
import pathways
from diagnostics import confirmed, QUESTIONS

DAY = 86400
TIPS = {
    "self_pair": "Both positions were the same. Trace which indices are available before adding the current value.",
    "invalid_index": "An index was outside the array. Trace the first and last legal positions for n = 3.",
    "missing_pair": "Your program printed NONE when a pair existed. Check whether you inspect every candidate, including the last position.",
    "wrong_sum": "The chosen values missed the target condition. Substitute both values into the required expression by hand.",
    "invalid_format": "Print just two integer indices separated by a space, or the single word NONE.",
    "compile_error": "Start with the first compiler diagnostic. Fix that line and run the samples again.",
    "runtime_error": "Trace each array access on a one-element input before submitting again.",
    "time_limit": "Count how often the inner loop runs. Try looking up previously seen values.",
    "output_limit": "Remove debugging prints and return after printing a single answer.",
    "memory_limit": "Check the size of your largest allocation. Store only the values and positions you need.",
    "compile_limit": "Reduce large generated constants and template expansion, then compile again.",
}
TRACES = {
    "self_pair": (
        "Distinct positions",
        "For target 6, what should [3, 3] and [3, 4, 5] return, respectively?",
        ["NONE and NONE", "0 1 and NONE", "0 0 and 0 0"],
        1,
        "Two copies of 3 occupy indices 0 and 1. The second array has only one 3, so it cannot form 6.",
    ),
    "invalid_index": (
        "Index bounds",
        "What is the last valid index for lengths 0, 1 and 4?",
        ["0, 1, 4", "None, 1, 4", "None, 0, 3"],
        2,
        "An empty array has no positions. Otherwise positions run from zero through n − 1.",
    ),
    "missing_pair": (
        "Candidate coverage",
        "Which positions in [2, 9, 5] sum to 7?",
        ["0 2", "NONE", "1 2"],
        0,
        "The last element is 5. Comparing it with the earlier 2 finds the pair 0 2.",
    ),
    "wrong_sum": (
        "Target condition",
        "For [2, 7], which are the sum and absolute difference?",
        ["5 and 9", "9 and 5", "9 and −5"],
        1,
        "Adding yields 9. The absolute gap is 5 regardless of order.",
    ),
    "invalid_format": (
        "Output contract",
        "What should you print if no pair exists?",
        ["-1", "No pair", "NONE"],
        2,
        "The checker accepts the single token NONE when no pair exists.",
    ),
}


def slug_of(job):
    return job.version.rsplit("-v", 1)[0]


def evidence(s, wid, cutoff):
    eligible = {
        a.slug
        for a in s.scalars(select(Assignment).filter_by(workspace=wid))
        if a.opened is not None
        and a.opened >= a.due
        and (a.purpose != "delayed" or a.opened >= a.instructed + 7 * DAY)
    }
    rows = s.execute(
        select(Job, Feedback)
        .join(Feedback, Feedback.attempt == Job.id)
        .where(
            Feedback.workspace == wid,
            Job.workspace == wid,
            Feedback.completed <= cutoff,
        )
        .order_by(Job.created, Job.id)
    )
    # Preserve the original opportunity order. A corrected grade is not a retry.
    effective = {}
    roots = {}
    for j, f in rows:
        if TASKS[slug_of(j)][1] != "direct" and slug_of(j) not in eligible:
            continue
        if j.replaces and j.replaces not in roots:
            continue
        root = roots.get(j.replaces, j.id)
        roots[j.id] = root
        if j.replaces:
            from types import SimpleNamespace

            original = effective[root][0]
            j = SimpleNamespace(
                **{
                    k: v
                    for k, v in vars(j).items()
                    if not k.startswith("_") and k != "created"
                },
                created=original.created,
            )
        effective[root] = (j, f)
    return list(effective.values())


def matched_reports(rows, cutoff):
    groups = defaultdict(list)
    for j, f in rows:
        slug = slug_of(j)
        if slug in NEW:
            m = pathways.META[slug]
            groups[" · ".join([m["topic"], m["skill"], m["difficulty"]])].append((j, f))
    return {
        name: aggregate(group, cutoff, bank_group=True)
        for name, group in groups.items()
    }


def aggregate(rows, cutoff, *, bank_group=False):
    traces = (
        {tag: (note,) for tag, note in pathways.SIGNALS.items()}
        if bank_group
        else TRACES
    )
    tasks = {}
    for j, f in rows:
        if (
            slug_of(j) not in (NEW if bank_group else ORIGINAL)
            or j.kind != "submit"
            or j.mode == "fake"
            or j.result["verdict"] in ("infrastructure_error", "ungraded")
            or f.completed > cutoff
        ):
            continue
        slug = slug_of(j)
        t = tasks.setdefault(
            slug,
            dict(
                slug=slug,
                name=TASKS[slug][0],
                purpose=TASKS[slug][1],
                first=j.created,
                ids=[],
                tags=[],
                solved=False,
                hints=False,
                compile=0,
                review=None,
            ),
        )
        if t["solved"]:
            continue
        t["ids"].append(j.id)
        t["hints"] |= bool(j.hints)
        t["compile"] += int(j.result["verdict"] == "compile_error")
        tag = confirmed(j.tag) if bank_group else j.tag
        if tag in traces and tag not in t["tags"]:
            t["tags"].append(tag)
        if j.result["verdict"] == "accepted":
            t["solved"] = True
            if f.review and f.review["at"] <= cutoff:
                t["review"] = f.review["matches"]
    all_tasks = list(tasks.values())

    def independent(t):
        return t["solved"] and not t["hints"]

    def solved(t):
        return t["solved"]

    def rate(title, group, predicate, minimum):
        hits = sum(bool(predicate(t)) for t in group)
        return dict(
            title=title,
            n=hits,
            d=len(group),
            minimum=minimum,
            value=round(100 * hits / len(group), 1) if len(group) >= minimum else None,
            tasks=[t["slug"] for t in group],
        )

    def purpose(kind):
        return [t for t in all_tasks if t["purpose"] == kind]

    patterns = []
    for tag, trace in traces.items():
        group = [t for t in all_tasks if tag in t["tags"]]
        if group:
            patterns.append(dict(rate(trace[0], group, solved, 2), tag=tag))
    patterns.sort(key=lambda p: (p["d"] < 2, p["n"] == p["d"], p["n"] - p["d"]))
    weeks = defaultdict(list)
    for t in all_tasks:
        weeks[
            datetime.fromtimestamp(t["first"], timezone.utc).strftime("%G-W%V")
        ].append(t)
    weekly = [rate(k, v, independent, 3) for k, v in sorted(weeks.items())]
    earlier = all_tasks[:3]
    later = all_tasks[3:][-3:]
    before = rate("Earlier", earlier, independent, 3)
    after = rate("Later", later, independent, 3)
    delta = round(100 * (after["n"] - before["n"]) / 3, 1) if len(later) == 3 else None
    failed = [t for t in all_tasks if not t["solved"] or len(t["ids"]) > 1]
    metrics = [
        rate("Conceptual understanding", purpose("direct"), solved, 3),
        rate("Retention", purpose("delayed"), independent, 2),
        rate("Application", purpose("transfer"), independent, 2),
        rate(
            "Efficiency",
            [t for t in all_tasks if t["review"] is not None],
            lambda t: t["review"],
            2,
        ),
        dict(
            patterns[0] if patterns else rate("", [], solved, 2), title="Error handling"
        ),
        dict(after, title="Learning progression", value=delta, before=before),
        dict(
            weekly[-1] if weekly else rate("", [], independent, 3),
            title="Consistency and independence",
        ),
    ]
    return dict(
        rule="bank-v1" if bank_group else "indices-v1",
        cutoff=cutoff,
        tasks=all_tasks,
        metrics=metrics,
        weekly=weekly,
        patterns=patterns,
        solved=sum(map(solved, all_tasks)),
        unaided=sum(map(independent, all_tasks)),
        first_pass=len(all_tasks) - len(failed),
        submits=sum(len(t["ids"]) for t in all_tasks),
        compile_errors=sum(t["compile"] for t in all_tasks),
        assisted=sum(t["hints"] for t in all_tasks),
        recovered=sum(map(solved, failed)),
        initially_failed=len(failed),
    )


def recommend(state, profile, now):
    previous = state.reviews
    if any(r["status"] == "pending" for r in previous):
        return
    if (
        previous
        and previous[-1]["status"] == "skipped"
        and now < previous[-1]["at"] + DAY
    ):
        return
    for pattern in profile["patterns"]:
        if pattern["d"] < 2:
            continue
        if any(
            r["tag"] == pattern["tag"] and r["count"] >= pattern["d"] for r in previous
        ):
            continue
        state.reviews = previous + [
            dict(
                id=uid(),
                tag=pattern["tag"],
                count=pattern["d"],
                status="pending",
                opened=now,
                at=now,
                tasks=pattern["tasks"],
            )
        ]
        return


def schedule(s, state, seen, now):
    # The owner lock serializes assignment selection, exposure and consent.
    pair_reviews = [r for r in state.reviews if r["tag"] in TRACES]
    if pair_reviews:
        last = pair_reviews[-1]
        if last["status"] in ("pending", "skipped"):
            return []
        base, trigger = last["at"], last["id"]
    else:
        solved = {}
        for job, feedback in evidence(s, state.workspace, now):
            slug = slug_of(job)
            if (
                slug in ORIGINAL
                and TASKS[slug][1] == "direct"
                and job.result["verdict"] == "accepted"
            ):
                solved.setdefault(slug, feedback)
        if len(solved) < 2:
            return []
        instruction = list(solved.values())[1]
        base, trigger = instruction.completed, instruction.attempt
    slots = []
    for purpose, delay in [("transfer", DAY), ("delayed", 7 * DAY)]:
        previous = list(
            s.scalars(
                select(Assignment).filter_by(workspace=state.workspace, purpose=purpose)
            )
        )
        previous = [a for a in previous if a.slug in ORIGINAL]
        active = next((a for a in previous if a.completed is None), None)
        if active and active.opened is not None:
            continue
        if not active:
            candidates = [
                k
                for k, v in TASKS.items()
                if k in ORIGINAL and v[1] == purpose and k not in seen
            ]
            if not candidates:
                continue
            if pair_reviews and pair_reviews[-1]["tag"] == "wrong_sum":
                candidates.reverse()
            slug = candidates[0]
            due = max([base + delay] + [a.completed + delay for a in previous])
            active = Assignment(
                workspace=state.workspace,
                purpose=purpose,
                slug=slug,
                version=slug + "-v1",
                trigger=trigger,
                instructed=base,
                due=due,
            )
            s.add(active)
            s.flush()
        slots.append(
            dict(
                purpose=purpose,
                due=active.due,
                slug=active.slug if now >= active.due else None,
            )
        )
    return slots


def exposures(s, wid):
    return set(s.scalars(select(Practice.slug).filter_by(workspace=wid)))


def process(s, state, f):
    if f.status != "pending":
        return
    rows = evidence(s, state.workspace, f.completed)
    j = s.get(Job, f.attempt)
    if j.replaces:
        # Keep already exposed checks. Discard stale unexposed recommendations.
        slug = slug_of(j)
        for a in s.scalars(select(Assignment).filter_by(workspace=state.workspace)):
            if a.opened is None and (
                a.trigger == j.replaces or (slug in ORIGINAL and a.slug in ORIGINAL)
            ):
                s.delete(a)
            elif a.slug == slug and a.opened is not None:
                a.completed = next(
                    (
                        feedback.completed
                        for job, feedback in rows
                        if slug_of(job) == slug and job.result["verdict"] == "accepted"
                    ),
                    None,
                )
        state.reviews = [r for r in state.reviews if slug not in r["tasks"]]
        s.flush()
    if slug_of(j) in NEW:
        slug = slug_of(j)
        pathways.process_new(s, state, f, j, slug)
        tag = confirmed(j.tag)
        if (
            tag in QUESTIONS
            and j.kind == "submit"
            and j.mode != "fake"
            and j.result["verdict"] == "wrong_answer"
        ):
            patterns = [
                dict(tag=tag, tasks=p["tasks"], d=len(p["tasks"]))
                for p in pathways.next_step(rows)["patterns"]
                if p["tag"] == tag and slug in p["tasks"]
            ]
            if patterns:
                recommend(state, {"patterns": patterns}, f.completed)
                if (
                    state.reviews
                    and state.reviews[-1]["tag"] == tag
                    and state.reviews[-1]["status"] == "pending"
                ):
                    f.message += " Similar results appeared on different problems. Try the short check in Progress."
        return
    profile = aggregate(rows, f.completed)
    slug = slug_of(j)
    assignment = s.get(Assignment, (state.workspace, TASKS[slug][1], slug))
    if assignment and not assignment.completed and j.result["verdict"] == "accepted":
        assignment.completed = f.completed
    from cohort import freeze

    freeze(s, state, f.completed)
    f.snapshot = profile
    if j.result["verdict"] == "accepted":
        f.message = (
            "Solved with a hint. Try explaining why a position cannot match itself."
            if j.hints
            else "Solved without a platform hint. Check whether your approach still works with duplicate values."
        )
    else:
        f.message = TIPS.get(
            j.tag or j.result["verdict"],
            "Trace one sample by hand and compare both indices.",
        )
    f.status = "fallback"
    recommend(state, profile, f.completed)
    schedule(s, state, exposures(s, state.workspace), f.completed)
    if state.reviews and state.reviews[-1]["status"] == "pending":
        trace = state.reviews[-1]
        if slug_of(j) in trace["tasks"]:
            f.message += f" {TRACES[trace['tag']][0]} came up on {trace['count']} different problems. Try the short check in Progress."


def drain(s, state, allow_model=False):
    requests = []
    # Workspace row lock serializes this short transaction with consent and responses.
    for f in s.scalars(
        select(Feedback)
        .filter_by(workspace=state.workspace, status="pending")
        .order_by(Feedback.completed)
        .with_for_update()
    ):
        process(s, state, f)
        if (
            not allow_model
            or os.getenv("FEEDBACK_MODE") != "ollama"
            or not state.reviews
        ):
            continue
        trace = state.reviews[-1]
        job = s.get(Job, f.attempt)
        if (
            trace["status"] != "pending"
            or trace["tag"] not in TRACES
            or trace["tag"] != job.tag
            or slug_of(job) not in trace["tasks"]
        ):
            continue
        f.status = "writing"
        f.snapshot = dict(
            f.snapshot,
            tutor=dict(
                model=local_tutor.MODEL,
                prompt=local_tutor.PROMPT,
                template=job.tag,
                expires=time.time() + 12,
            ),
        )
        requests.append((f.attempt, state.workspace, trace))
    return requests


def tick():
    with Session.begin() as s:
        w = s.scalar(
            select(Workspace)
            .join(Feedback, Workspace.id == Feedback.workspace)
            .where(Feedback.status == "pending")
            .with_for_update(of=Workspace, skip_locked=True)
            .limit(1)
        )
        if not w:
            return False
        state = s.get(Learning, w.id)
        if state:
            requests = drain(s, state, allow_model=True)
        else:
            return False
    for request in requests:
        local_tutor.finish(*request)
    return True


if __name__ == "__main__":
    from store import pulse

    while True:
        try:
            worked = tick()
            pulse("feedback")
            if not worked:
                time.sleep(0.45)
        except OperationalError:
            time.sleep(2)
