"""Instructor-only curriculum summaries. No source, private cases, or learner rows."""

from collections import Counter, defaultdict
from pathlib import Path
import json, time
from sqlalchemy import select
from class_models import Member, Audit, Study
from store import Edition, Publication, Learning, Assignment, PILOT
from learning import TRACES, evidence, slug_of
from diagnostics import QUESTIONS, confirmed
from bank import META, SIGNALS
from problem import TASKS, NEW, private_cases
import editorial, study
from bank_digest import manifest

CHECKS = {**TRACES, **QUESTIONS}
ON = "diagnostic-sharing:on"
OFF = "diagnostic-sharing:off"


def diagnostic_since(s, m):
    if not m.shared:
        return None
    row = s.scalar(
        select(Audit)
        .where(Audit.actor == m.id, Audit.event.in_([ON, OFF]), Audit.at >= m.shared)
        .order_by(Audit.at.desc(), Audit.id.desc())
        .limit(1)
    )
    return row.at if row and row.event == ON else None


def visible_count(count, total, minimum):
    # Prevent recovering a small complement by subtraction.
    return (
        count
        if total >= minimum
        and (count in (0, total) or min(count, total - count) >= minimum)
        else None
    )


def classroom(s, cohort, now, minimum):
    groups = defaultdict(Counter)
    outcomes = defaultdict(Counter)
    members = s.scalars(
        select(Member)
        .filter_by(cohort=cohort, role="student", revoked=None)
        .where(Member.shared.is_not(None))
    )
    for m in members:
        if not m.workspace:
            continue
        state = s.get(Learning, m.workspace)
        if not state:
            continue
        start = max(state.since, m.shared)
        opt = diagnostic_since(s, m)
        first = {}
        signals = defaultdict(lambda: defaultdict(set))
        after_opt = defaultdict(set)
        solved = set()
        disputed = set()
        by_skill = defaultdict(set)
        for j, f in evidence(s, m.workspace, now):
            slug = slug_of(j)
            if (
                slug not in META
                or j.created < start
                or j.kind != "submit"
                or j.mode not in ("docker", "remote")
                or j.status != "completed"
            ):
                continue
            verdict = j.result["verdict"]
            if verdict in ("ungraded", "infrastructure_error"):
                continue
            meta = META[slug]
            key = (meta["topic"], meta["skill"])
            by_skill[key].add(slug)
            first.setdefault(key, verdict == "accepted" and not j.hints)
            if f.rating == "flagged":
                disputed.add(key)
            if slug in solved:
                continue
            if verdict == "accepted":
                solved.add(slug)
            tag = confirmed(j.tag) if slug in NEW else j.tag
            if (
                verdict == "wrong_answer"
                and (tag in SIGNALS or tag in TRACES)
                and f.rating != "withdrawn"
            ):
                signals[key][tag].add(slug)
                if opt and j.created >= opt:
                    after_opt[tag].add(slug)
        pending = {
            a.slug
            for a in s.scalars(
                select(Assignment).filter_by(workspace=m.workspace, completed=None)
            )
            if a.instructed >= start
        }
        for key, slugs in by_skill.items():
            if len(slugs) < 2:
                continue
            c = groups[key]
            c["eligible"] += 1
            c["first"] += int(first[key])
            c["flagged"] += int(key in disputed)
            c["pending"] += int(
                any(
                    x in META and (META[x]["topic"], META[x]["skill"]) == key
                    for x in pending
                )
            )
            for tag, tasks in signals[key].items():
                if len(tasks) >= 2:
                    c[tag] += 1
        seen = set()
        for r in reversed(state.reviews):
            tag = r["tag"]
            if (
                not opt
                or tag in seen
                or tag not in CHECKS
                or r.get("opened", 0) < opt
                or len(set(r["tasks"])) < 2
                or not set(r["tasks"]) <= after_opt[tag]
            ):
                continue
            seen.add(tag)
            outcomes[tag][r["status"]] += 1
    skills = []
    for (topic, skill), c in sorted(groups.items()):
        n = c["eligible"]
        if n < minimum:
            continue
        skills.append(
            dict(
                topic=topic,
                skill=skill,
                eligible=n,
                first=visible_count(c["first"], n, minimum),
                pending=visible_count(c["pending"], n, minimum),
                flagged=visible_count(c["flagged"], n, minimum),
                patterns=[
                    dict(tag=t, count=c[t])
                    for t in sorted(c)
                    if (t in SIGNALS or t in TRACES) and visible_count(c[t], n, minimum)
                ],
            )
        )
    diagnostics = {}
    for tag, c in outcomes.items():
        if sum(c.values()) >= minimum and min(c.values()) >= minimum:
            diagnostics[tag] = {
                k: c[k] for k in ("correct", "failed", "pending", "skipped")
            }
    return skills, diagnostics


def report(s, m, minimum):
    now = time.time()
    skills, outcomes = classroom(s, m.cohort, now, minimum)
    baseline = json.loads(Path(__file__).with_name("quality_baseline.json").read_text())
    hashes = manifest()
    pubs = {
        h.slug: h for h in s.scalars(select(Publication).filter_by(cohort=m.cohort))
    }
    versions = defaultdict(list)
    for e in s.scalars(
        select(Edition).filter_by(cohort=m.cohort).order_by(Edition.number.desc())
    ):
        if e.slug in META:
            versions[e.slug].append(e)
    actors = {
        u.id: u.alias
        for u in s.scalars(
            select(Member)
            .filter_by(cohort=m.cohort)
            .where(Member.role.in_(["instructor", "reviewer"]))
        )
    }
    items = []
    for slug, meta in META.items():
        code = meta["code"]
        h = pubs.get(slug)
        history = versions[slug]
        live = next((v for v in history if h and h.live == v.id), None)
        qa = baseline.get(code, {})
        matched = qa.get("digest") == hashes[code]["sha256"]
        items.append(
            dict(
                slug=slug,
                code=code,
                title=live.payload["title"] if live else TASKS[slug][0],
                topic=meta["topic"],
                skill=meta["skill"],
                level=meta["difficulty"],
                purpose=TASKS[slug][1],
                active=live.number if live else 1,
                available=editorial.released(slug, live) and not (h and h.frozen),
                paused=bool(h and h.frozen),
                public=len(TASKS[slug][-1]),
                hidden=len(private_cases(slug))
                + (len(live.payload["extra"]) if live else 0),
                baseline={k: v for k, v in qa.items() if k != "digest"}
                if matched
                else None,
                history=[
                    dict(
                        number=e.number,
                        status=e.phase,
                        created=e.created,
                        reason=e.payload["reason"],
                        author=actors.get(e.author),
                        reviewer=actors.get(e.reviewer),
                        extra=len(e.payload["extra"]),
                    )
                    for e in history
                ],
            )
        )
    return dict(
        asOf=now,
        minimum=minimum,
        cohort=m.cohort,
        locked=bool(s.get(Study, m.cohort)),
        closed=PILOT and not study.enrollment_open(),
        items=items,
        skills=skills,
        cues=[
            dict(
                tag=t,
                label=CHECKS[t][0] if t in CHECKS else t.replace("_", " ").capitalize(),
                hint=SIGNALS.get(t),
                question=CHECKS[t][1] if t in CHECKS else None,
                outcomes=outcomes.get(t),
            )
            for t in sorted(set(SIGNALS) | set(TRACES))
        ],
    )
