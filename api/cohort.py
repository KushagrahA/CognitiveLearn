"""Class-scoped access and blinded review of immutable submission windows."""

import hashlib
import secrets
import time
from collections import Counter
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, delete
from sqlalchemy.orm import load_only
from class_models import Member, Window, Audit, Study
import study
from store import Job, PILOT, Learning, Feedback, Assignment, uid
from learning import aggregate, evidence
from problem import TASKS, ORIGINAL

LABELS = {
    "boundary": "Repeated boundary error",
    "implementation": "Implementation difficulty",
    "index_reuse": "Repeated index reuse",
    "optimisation": "Optimisation opportunity",
    "no_pattern": "No clear pattern",
}
ROLES = ("student", "instructor", "reviewer", "adjudicator")
MIN_GROUP = 5


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def audit(s, m, event):
    s.add(Audit(actor=m.id, event=event, at=time.time()))


def issue(s, cohort, alias, role, split=None, review_after=2):
    m = s.scalar(select(Member).filter_by(cohort=cohort, alias=alias).with_for_update())
    if not m:
        m = Member(
            cohort=cohort,
            alias=alias,
            role=role,
            split=split,
            review_after=review_after,
        )
        s.add(m)
        s.flush()
    elif (
        m.role != role
        or m.revoked
        or m.workspace
        or m.split != split
        or m.review_after != review_after
    ):
        raise ValueError("Alias already assigned or revoked")
    code = secrets.token_urlsafe(32)
    m.invitation = digest(code)
    m.expires = time.time() + 86400
    m.session = None
    audit(s, m, "invite:" + role)
    return code


def membership(s, w):
    return s.scalar(
        select(Member).filter_by(workspace=w.id, revoked=None).with_for_update()
    )


def withdraw(s, m):
    if m:
        m.shared = m.research = m.suggestion = m.complexity_since = None
        s.execute(delete(Window).filter_by(member=m.id))
        audit(s, m, "withdraw")


def rows_since(s, m, start, cutoff):
    return [
        (j, f)
        for j, f in evidence(s, m.workspace, cutoff)
        if j.version.rsplit("-v", 1)[0] in ORIGINAL
        and j.created >= start
        and j.mode in ("docker", "remote")
        and j.kind == "submit"
    ]


def freeze(s, state, cutoff):
    m = s.scalar(
        select(Member)
        .options(
            load_only(
                Member.id,
                Member.workspace,
                Member.research,
                Member.cohort,
                Member.complexity_since,
                Member.review_after,
                Member.revoked,
            )
        )
        .filter_by(workspace=state.workspace, revoked=None)
        .with_for_update()
    )
    if not m or not m.research or s.scalar(select(Window.id).filter_by(member=m.id)):
        return
    rows = rows_since(s, m, m.research, cutoff)
    if PILOT:
        plan = s.get(Study, m.cohort)
        if (
            not study.collecting(plan)
            or m.research < plan.opened
            or cutoff >= plan.deadline
        ):
            return
        rows = study.direct(rows)
    rows = [(j, f) for j, f in rows if not j.edition and not j.replaces]
    tasks = aggregate(rows, cutoff)["tasks"]
    if len(tasks) < m.review_after:
        return
    lookup = {j.id: (j, f) for j, f in rows}
    for t in tasks:
        observed = [lookup[i] for i in t["ids"]]
        t["last_at"] = observed[-1][1].completed
        t["runtime"] = sum(j.result["verdict"] == "runtime_error" for j, _ in observed)
        t["review_at"] = (
            observed[-1][1].review["at"] if t["review"] is not None else None
        )
        t["ids"] = [f"{t['slug']}-{i + 1}" for i in range(len(observed))]
        t["outcomes"] = [j.result["verdict"] for j, _ in observed]
        t["signals"] = [
            dict(tag=j.tag, hints=j.hints, version=j.version) for j, _ in observed
        ]
    s.add(Window(member=m.id, cutoff=cutoff, packet=tasks))
    s.flush()


def stage(window):
    if window.decision:
        return "resolved"
    if len(window.votes) < 2:
        return "open"
    return (
        "agreed" if window.votes[0]["label"] == window.votes[1]["label"] else "disputed"
    )


def eligible(s, cohort):
    conditions = []
    if PILOT:
        plan = s.get(Study, cohort)
        if not study.collecting(plan):
            return select(Window).where(False)
        conditions = [Member.research >= plan.opened, Window.cutoff < plan.deadline]
    return (
        select(Window)
        .join(Member, Member.id == Window.member)
        .join(Learning, Learning.workspace == Member.workspace)
        .where(
            *conditions,
            ~select(Job.id)
            .where(
                Job.workspace == Member.workspace,
                Job.replaces.is_not(None),
                Job.created >= Window.cutoff,
            )
            .exists(),
            Member.cohort == cohort,
            Member.revoked.is_(None),
            Member.research.is_not(None),
            Member.research <= Window.cutoff,
            Learning.since <= Window.cutoff,
        )
    )


def dashboard(s, staff):
    learners = []
    patterns = Counter()
    pending = 0
    for m in s.scalars(
        select(Member)
        .filter_by(cohort=staff.cohort, role="student", revoked=None)
        .where(Member.shared.is_not(None))
    ):
        state = s.get(Learning, m.workspace)
        if not state:
            continue
        rows = rows_since(s, m, m.shared, time.time())
        report = aggregate(rows, time.time())
        if len(report["tasks"]) < 2:
            continue
        recurring = [p["title"] for p in report["patterns"] if p["d"] >= 2]
        patterns.update(recurring)
        followups = [
            a
            for a in s.scalars(select(Assignment).filter_by(workspace=m.workspace))
            if a.slug in ORIGINAL and a.instructed >= m.shared
        ]
        pending += any(not a.completed for a in followups)
        learners.append(
            dict(
                alias=m.alias,
                id=m.id,
                recurring=recurring,
                solved=report["solved"],
                attempted=len(report["tasks"]),
                suggestion=m.suggestion,
                followups=[dict(due=a.due, done=bool(a.completed)) for a in followups],
                attempts=[
                    dict(
                        task=TASKS[j.version.rsplit("-v", 1)[0]][0],
                        date=j.created,
                        verdict=j.result["verdict"],
                        hints=j.hints,
                        tag=j.tag,
                        flagged=f.rating in ("flagged", "kept", "withdrawn"),
                        flag_id=j.id if f.rating == "flagged" else None,
                        tip=f.message if f.rating == "flagged" else None,
                        resolution=f.rating
                        if f.rating in ("kept", "withdrawn")
                        else None,
                    )
                    for j, f in rows
                ],
            )
        )
    if len(learners) < MIN_GROUP:
        return {"suppressed": True}
    return dict(
        suppressed=False,
        learners=learners,
        patterns=dict(patterns),
        pending=pending,
        recurring=sum(bool(x["recurring"]) for x in learners),
    )


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Code(Strict):
    code: str = Field(min_length=32, max_length=90)


class Choices(Strict):
    share: bool
    diagnostics: bool = False
    research: bool
    complexity: bool = False
    version: str | None = None


class Vote(Strict):
    label: Literal[
        "boundary", "implementation", "index_reuse", "optimisation", "no_pattern"
    ]
    evidence: list[str] = Field(min_length=1, max_length=100)
    secondary: list[str] = Field(default_factory=list, max_length=4)


class Resolution(Strict):
    decision: Literal["kept", "withdrawn"]


class Suggest(Strict):
    slug: Literal["two-sum", "pair-difference", "pair-mean"]


def routes(database, user):
    import quality

    router = APIRouter(prefix="/api/v1/classes")

    def staff(request: Request, s=Depends(database)):
        if PILOT:
            from accounts import identity

            m = identity(request, s)
            if m.role not in ("instructor", "reviewer", "adjudicator"):
                raise HTTPException(403)
            return m
        key = digest(request.cookies.get("cl_staff", ""))
        m = s.scalar(
            select(Member).filter_by(session=key, revoked=None).with_for_update()
        )
        if not m or m.role == "student" or m.until <= time.time():
            raise HTTPException(401, "Use a fresh staff invitation.")
        if request.method != "GET" and request.headers.get("x-class-session") != digest(
            key
        ):
            raise HTTPException(403, "Reopen staff view.")
        return m

    def redeem(s, code, student):
        m = s.scalar(
            select(Member)
            .filter_by(invitation=digest(code), revoked=None)
            .with_for_update()
        )
        if not m or m.expires <= time.time() or (m.role == "student") != student:
            raise HTTPException(403, "Invalid or expired invitation.")
        m.invitation = None
        audit(s, m, "redeem")
        return m

    @router.post("/login")
    def login(payload: Code, response: Response, s=Depends(database)):
        if PILOT:
            raise HTTPException(404)
        m = redeem(s, payload.code, False)
        token = secrets.token_urlsafe(32)
        m.session = digest(token)
        m.until = time.time() + 3600
        s.commit()
        response.set_cookie(
            "cl_staff",
            token,
            path="/api/v1/classes",
            max_age=3600,
            httponly=True,
            samesite="strict",
        )
        return {"role": m.role}

    @router.post("/logout")
    def logout(response: Response, m=Depends(staff), s=Depends(database)):
        if PILOT:
            raise HTTPException(404)
        m.session = None
        audit(s, m, "logout")
        s.commit()
        response.delete_cookie("cl_staff", path="/api/v1/classes")
        return {"ok": True}

    @router.post("/join")
    def join(payload: Code, w=Depends(user), s=Depends(database)):
        if PILOT:
            raise HTTPException(404)
        if s.scalar(select(Member).filter_by(workspace=w.id)):
            raise HTTPException(409, "Already enrolled")
        m = redeem(s, payload.code, True)
        m.workspace = w.id
        s.commit()
        return {"ok": True}

    @router.get("/mine")
    def mine(w=Depends(user), s=Depends(database)):
        m = membership(s, w)
        if not m:
            return {"joined": False}
        plan = s.get(Study, m.cohort) if PILOT else None
        progress = []
        if m.research and study.collecting(plan):
            rows = study.direct(rows_since(s, m, m.research, time.time()))
            progress = [
                slug
                for slug in study.TASKS
                if any(j.version == slug + "-v1" for j, _ in rows)
            ]
        return dict(
            study_open=not PILOT or study.collecting(plan),
            terms=plan.terms if plan else None,
            deadline=plan.deadline if plan else None,
            version=study.VERSION,
            complexity=bool(m.complexity_since),
            progress=progress,
            joined=True,
            review_after=m.review_after,
            cohort=m.cohort,
            alias=m.alias,
            share=bool(m.shared),
            diagnostics=bool(quality.diagnostic_since(s, m)),
            research=bool(m.research),
            analytics=bool(s.get(Learning, w.id)),
            suggestion=m.suggestion,
        )

    @router.put("/choices")
    def choices(body: Choices, w=Depends(user), s=Depends(database)):
        m = membership(s, w)
        if not m:
            raise HTTPException(403)
        if (body.share or body.research) and not s.get(Learning, w.id):
            raise HTTPException(409, "Enable learning insights in Progress first.")
        if PILOT and body.research:
            plan = s.get(Study, m.cohort)
            if not study.collecting(plan) or body.version != study.VERSION:
                raise HTTPException(
                    409, "Research enrollment is closed or terms have changed."
                )
        if body.complexity and not body.research:
            raise HTTPException(422, "Code review requires research consent.")
        m.complexity_since = (
            (m.complexity_since or time.time()) if body.complexity else None
        )
        if not body.research:
            s.execute(delete(Window).filter_by(member=m.id))
        if body.diagnostics and not body.share:
            raise HTTPException(422, "Diagnostic sharing needs instructor sharing.")
        was = bool(quality.diagnostic_since(s, m))
        if not body.share:
            m.suggestion = None
        m.shared = (m.shared or time.time()) if body.share else None
        if was != body.diagnostics:
            audit(s, m, quality.ON if body.diagnostics else quality.OFF)
        m.research = (m.research or time.time()) if body.research else None
        audit(
            s,
            m,
            f"{study.VERSION}:share={body.share},research={body.research},complexity={body.complexity}",
        )
        s.commit()
        return {"ok": True}

    @router.get("/quality")
    def curriculum(m=Depends(staff), s=Depends(database)):
        if m.role != "instructor":
            raise HTTPException(403)
        return quality.report(s, m, MIN_GROUP)

    @router.get("/desk")
    def desk(m=Depends(staff), s=Depends(database)):
        base = dict(
            cohort=m.cohort,
            alias=m.alias,
            role=m.role,
            csrf="" if PILOT else digest(m.session),
        )
        if m.role == "instructor":
            return dict(**base, **dashboard(s, m))
        queue = []
        for win in s.scalars(eligible(s, m.cohort).order_by(Window.cutoff)):
            own = any(v["reviewer"] == m.id for v in win.votes)
            if own:
                continue
            if stage(win) != ("open" if m.role == "reviewer" else "disputed"):
                continue
            queue.append(
                dict(
                    id=win.id,
                    cutoff=win.cutoff,
                    tasks=win.packet,
                    prior=[
                        dict(
                            label=v["label"],
                            evidence=v["evidence"],
                            secondary=v["secondary"],
                        )
                        for v in win.votes
                    ]
                    if m.role == "adjudicator"
                    else [],
                )
            )
        return dict(**base, queue=queue, labels=LABELS)

    @router.put("/suggest/{member}")
    def suggest(member: str, body: Suggest, m=Depends(staff), s=Depends(database)):
        if m.role != "instructor":
            raise HTTPException(403)
        target = s.scalar(
            select(Member)
            .filter_by(id=member, cohort=m.cohort, revoked=None)
            .with_for_update()
        )
        if (
            not target
            or not target.shared
            or not any(x["id"] == member for x in dashboard(s, m).get("learners", []))
        ):
            raise HTTPException(404)
        target.suggestion = body.slug
        audit(s, m, "suggest:" + body.slug)
        s.commit()
        return {"ok": True}

    @router.put("/flag/{member}/{attempt}")
    def resolve(
        member: str,
        attempt: str,
        body: Resolution,
        m=Depends(staff),
        s=Depends(database),
    ):
        if m.role != "instructor":
            raise HTTPException(403)
        target = s.scalar(
            select(Member)
            .filter_by(id=member, cohort=m.cohort, revoked=None)
            .with_for_update()
        )
        if (
            not target
            or not target.shared
            or not any(
                a["flag_id"] == attempt
                for person in dashboard(s, m).get("learners", [])
                if person["id"] == member
                for a in person["attempts"]
            )
        ):
            raise HTTPException(404)
        f = s.get(Feedback, attempt, with_for_update=True, populate_existing=True)
        if not f or f.rating != "flagged" or f.workspace != target.workspace:
            raise HTTPException(409)
        f.rating = body.decision
        audit(s, m, "flag:" + attempt + ":" + body.decision)
        s.commit()
        return {"ok": True}

    @router.post("/label/{window}")
    def label(window: str, body: Vote, m=Depends(staff), s=Depends(database)):
        if m.role not in ("reviewer", "adjudicator"):
            raise HTTPException(403)
        win = s.scalar(
            eligible(s, m.cohort).where(Window.id == window).with_for_update(of=Window)
        )
        if not win:
            raise HTTPException(404)
        if any(v["reviewer"] == m.id for v in win.votes) or win.decision:
            raise HTTPException(409, "Already reviewed")
        allowed = {i for t in win.packet for i in t["ids"]}
        if not set(body.evidence) <= allowed or not set(body.secondary) <= set(
            LABELS
        ) - {body.label}:
            raise HTTPException(422, "Check evidence and labels")
        selected = set(body.evidence)
        if (
            len(selected) != len(body.evidence)
            or len(set(body.secondary)) != len(body.secondary)
            or "no_pattern" in body.secondary
        ):
            raise HTTPException(422, "Choose unique evidence and observations.")
        support = set()
        for t in win.packet:
            for i, key in enumerate(t["ids"]):
                if key not in selected:
                    continue
                tag = t["signals"][i]["tag"]
                outcome = t["outcomes"][i]
                if (
                    body.label == "boundary"
                    and tag == "invalid_index"
                    or body.label == "index_reuse"
                    and tag == "self_pair"
                    or body.label == "implementation"
                    and outcome in ("compile_error", "runtime_error")
                    or body.label == "optimisation"
                    and outcome == "accepted"
                    and t["review"] is False
                ):
                    support.add(t["slug"])
        if body.label != "no_pattern" and len(support) < 2:
            raise HTTPException(
                422, "Select matching evidence from two different problems."
            )
        vote = dict(**body.model_dump(), reviewer=m.id, at=time.time())
        if m.role == "adjudicator" and stage(win) == "disputed":
            win.decision = vote
        elif m.role == "reviewer" and stage(win) == "open":
            win.votes = [*win.votes, vote]
        else:
            raise HTTPException(409, "Review already closed")
        audit(s, m, "label:" + window)
        s.commit()
        return {"ok": True}

    import editorial

    editorial.routes(router, staff, database, audit)
    return router
