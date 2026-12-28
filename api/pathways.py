"""Local topic paths. Keep distinct-index study evidence strictly separate."""

from sqlalchemy import select
from store import Assignment
from problem import NEW, TASKS, ORIGINAL
from bank import META, LEGACY, SIGNALS
from diagnostics import confirmed


def code_slug(code):
    return LEGACY.get(code, code.lower())


def catalogue(seen):
    for slug in sorted(TASKS, key=lambda s: META.get(s, {}).get("code", "ZZZ")):
        title, purpose = TASKS[slug][:2]
        if purpose != "direct" and slug not in seen:
            continue
        m = META.get(slug)
        if m and NEW:
            yield dict(
                slug=slug,
                title=title,
                code=m["code"],
                topic=m["topic"],
                difficulty=m["difficulty"],
                skill=m["skill"],
                pre=code_slug(m["pre"]) if m["pre"] != "-" else None,
            )
        else:
            yield dict(
                slug=slug,
                title=title,
                topic="Extra practice" if NEW else "Arrays",
                difficulty="Medium",
                skill="Distinct positions",
            )


def next_step(rows):
    solved = set()
    signals = {}
    failures = {}
    latest = None
    for j, f in rows:
        slug = j.version.rsplit("-v", 1)[0]
        if (
            j.mode == "fake"
            or j.kind != "submit"
            or j.result["verdict"] in ("infrastructure_error", "ungraded")
        ):
            continue
        if slug in NEW:
            latest = slug
        if slug in solved:
            continue
        if j.result["verdict"] == "accepted":
            solved.add(slug)
        elif slug in NEW:
            failures[slug] = failures.get(slug, 0) + 1
            if j.result["verdict"] == "wrong_answer" and confirmed(j.tag) in SIGNALS:
                signals.setdefault(confirmed(j.tag), set()).add(slug)
    path = dict(
        solved=sorted(solved),
        patterns=[
            dict(tag=t, note=SIGNALS[t], tasks=sorted(v))
            for t, v in signals.items()
            if len(v) >= 2 and v - solved
        ],
    )
    if latest:
        m = META[latest]
        pre = code_slug(m["pre"])
        if latest not in solved:
            repeat = failures.get(latest, 0) >= 2 or any(
                latest in p["tasks"] for p in path["patterns"]
            )
            if pre in TASKS and (pre not in solved or repeat):
                path.update(
                    next=pre,
                    reason="Review the prerequisite, then retry " + m["title"] + ".",
                )
            else:
                path.update(
                    next=latest, reason="Retry after tracing a small case. " + m["tip"]
                )
        else:
            candidates = [
                s
                for s, v in META.items()
                if s not in solved and TASKS[s][1] == "direct"
            ]
            candidates.sort(
                key=lambda s: (
                    s not in failures,
                    code_slug(META[s]["pre"]) != latest,
                    META[s]["topic"] != m["topic"],
                )
            )
            for slug in candidates:
                p = META[slug]["pre"]
                if p == "-" or code_slug(p) in solved:
                    path.update(
                        next=slug,
                        reason="Build on your completed prerequisites."
                        if p != "-"
                        else "Start another topic.",
                    )
                    break
    return path


def process_new(s, state, f, j, slug):
    purpose = TASKS[slug][1]
    verdict = j.result["verdict"]
    m = META[slug]
    f.snapshot = dict(rule="bank-v1", skill=m["skill"], difficulty=m["difficulty"])
    f.status = "fallback"
    if verdict == "accepted":
        f.message = (
            "Solved with a hint. Reconstruct the key step unaided."
            if j.hints
            else "Solved without a platform hint. Explain why your method handles the smallest input."
        )
        if purpose != "direct":
            a = s.get(Assignment, (state.workspace, purpose, slug))
            if a and a.completed is None:
                a.completed = f.completed
    elif verdict == "wrong_answer":
        tag = confirmed(j.tag)
        f.message = (
            "Try this check. " + SIGNALS[tag]
            if tag in SIGNALS
            else "Trace a sample by hand and compare the output with the requested format."
        )
    elif verdict == "compile_error":
        f.message = "Fix the first compiler error, then rerun the samples."
    else:
        f.message = "Check termination, memory use and bounds on the smallest input."
    if verdict != "accepted" or purpose != "direct":
        return
    if any(
        r["status"] in ("pending", "skipped") and slug in r["tasks"]
        for r in state.reviews[-1:]
    ):
        return
    assign_followup(s, state, slug, j.id, f.completed)


def assign_followup(s, state, slug, trigger, at):
    m = META[slug]
    for other in NEW:
        check = META[other]
        kind = TASKS[other][1]
        if kind == "direct" or check["pre"] != m["code"]:
            continue
        if not s.get(Assignment, (state.workspace, kind, other)):
            from store import Practice

            if s.get(Practice, (state.workspace, other)):
                continue
            s.add(
                Assignment(
                    workspace=state.workspace,
                    purpose=kind,
                    slug=other,
                    version=other + "-v1",
                    trigger=trigger,
                    instructed=at,
                    due=at + 86400 * (7 if kind == "delayed" else 1),
                )
            )
            s.flush()


def slots(s, wid, now):
    return [
        dict(
            purpose=a.purpose,
            due=a.due,
            topic=META[a.slug]["topic"],
            slug=a.slug if now >= a.due else None,
        )
        for a in s.scalars(
            select(Assignment)
            .filter_by(workspace=wid, opened=None, completed=None)
            .order_by(Assignment.due)
        )
        if a.slug in NEW
    ]
