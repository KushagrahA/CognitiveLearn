from uuid import UUID
from typing import Literal
import secrets, hashlib, time
from fastapi import FastAPI, Request, HTTPException, Depends, Header, Response
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import select, text, func
from store import Session, Job, Workspace, MODE, uid, runner_ready
import pathways, editorial, lessons
from diagnostics import QUESTIONS

from store import Edition, Publication
from problem import NEW, ORIGINAL, starter, START, BUG, TASKS, stdin
from store import Practice, Learning, Feedback, Assignment
from learning import (
    aggregate,
    matched_reports,
    drain,
    evidence,
    exposures,
    schedule,
    TRACES,
    slug_of,
)

DIAGNOSTICS = {**TRACES, **QUESTIONS}
from sqlalchemy import delete
from cohort import routes, withdraw, membership

from store import PILOT

if PILOT:
    import accounts
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=[accounts.HOST]
    if PILOT
    else ["localhost", "127.0.0.1", "testserver"],
)
prefix = "/api/v1"


@app.middleware("http")
async def guard(request: Request, call_next):
    if PILOT:
        if (
            request.headers.get("host") != accounts.ORIGIN[8:]
            or request.headers.get("x-forwarded-proto") != "https"
        ):
            return JSONResponse({"detail": "HTTPS required"}, 403)
        if request.method != "GET" and request.headers.get("origin") != accounts.ORIGIN:
            return JSONResponse({"detail": "Origin rejected"}, 403)
    elif request.method != "GET" and request.headers.get("origin") not in (
        None,
        "http://127.0.0.1:5186",
        "http://localhost:5186",
        "http://127.0.0.1:8126",
        "http://localhost:8126",
    ):
        return JSONResponse({"detail": "Origin rejected"}, 403)
    if request.method != "GET" and request.headers.get("x-practice") != "1":
        return JSONResponse({"detail": "Use the local workspace."}, 403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Request-ID"] = uid()
    return response


def database():
    with Session() as session:
        yield session


def owner(request: Request, s=Depends(database)):
    if PILOT:
        member = accounts.identity(request, s)
        if member.role != "student" or not member.workspace:
            raise HTTPException(403)
        workspace = s.get(Workspace, member.workspace, with_for_update=True)
        if not workspace:
            raise HTTPException(403)
        return workspace
    token = request.cookies.get("practice")
    if token:
        return s.scalar(
            select(Workspace)
            .filter_by(owner=hashlib.sha256(token.encode()).hexdigest())
            .with_for_update()
        )


def user(w=Depends(owner)):
    if not w:
        raise HTTPException(401, "Reopen practice.")
    return w


@app.get("/api/ready")
def ready(s=Depends(database)):
    s.execute(text("SELECT id FROM workspaces LIMIT 1"))
    if PILOT:
        return {"mode": MODE if runner_ready() else "locked"}
    if MODE == "remote":
        from worker import compiler

        compiler()
    if not runner_ready():
        raise HTTPException(503, "Runner offline or checking isolation.")
    return {"mode": MODE}


def authorize(s, w, slug):
    if slug not in TASKS:
        raise HTTPException(404)
    if (
        PILOT
        and slug in NEW
        and not editorial.released(slug, editorial.current(s, w, slug)[0])
    ):
        raise HTTPException(404)
    if TASKS[slug][1] == "direct" or s.get(Practice, (w.id, slug)):
        return
    state = s.get(Learning, w.id)
    if not state or slug not in [
        a["slug"]
        for a in schedule(s, state, exposures(s, w.id), time.time())
        + pathways.slots(s, w.id, time.time())
    ]:
        raise HTTPException(404)


def draft(s, w, slug, e=None):
    authorize(s, w, slug)
    item = s.get(Practice, (w.id, slug))
    if not item:
        item = Practice(
            workspace=w.id,
            slug=slug,
            source=w.source if slug == "two-sum" else starter(slug),
            revision=w.revision if slug == "two-sum" else 0,
            hints=w.hints if slug == "two-sum" else 0,
        )
        if TASKS[slug][1] != "direct":
            assignment = s.get(Assignment, (w.id, TASKS[slug][1], slug))
            assignment.opened = time.time()
        s.add(item)
        s.flush()
    if e:
        key = slug + "@" + e.id
        revised = s.get(Practice, (w.id, key))
        if not revised:
            revised = Practice(
                workspace=w.id,
                slug=key,
                source=e.payload["starter"],
                hints=item.hints,
                reveals=item.reveals,
            )
            s.add(revised)
            s.flush()
        return revised
    return item


@app.post(prefix + "/sessions")
def start(
    response: Response, slug: str = "two-sum", w=Depends(owner), s=Depends(database)
):
    if not w:
        token = secrets.token_urlsafe(32)
        w = Workspace(owner=hashlib.sha256(token.encode()).hexdigest(), source=START)
        s.add(w)
        s.flush()
        response.set_cookie(
            "practice", token, httponly=True, samesite="strict", max_age=2592000
        )
    authorize(s, w, slug)
    e, frozen = editorial.current(s, w, slug, True)
    if frozen and not s.get(Practice, (w.id, slug)):
        raise HTTPException(409, "Under review.")
    item = draft(s, w, slug, e)
    s.commit()
    return dict(
        id=w.id,
        slug=slug,
        source=item.source,
        revision=item.revision,
        number=e.number if e else 1,
        frozen=frozen,
        hints=editorial.public(slug, e)["hints"][: item.hints],
        guided=slug in lessons.GUIDES and not frozen,
        lesson=lessons.guide(slug, item.hints) if not frozen else None,
        mode=MODE if not PILOT or runner_ready() else "locked",
    )


@app.get(prefix + "/runner")
def runner_status(w=Depends(user)):
    return {"mode": MODE if runner_ready() else "locked"}


@app.get(prefix + "/problems/{slug}")
def problem(slug: str, number: int = 1, w=Depends(owner), s=Depends(database)):
    if slug not in TASKS or (
        TASKS[slug][1] != "direct" and (not w or not s.get(Practice, (w.id, slug)))
    ):
        raise HTTPException(404)
    if not w and slug != "two-sum":
        raise HTTPException(404)
    if w:
        authorize(s, w, slug)
    e, frozen = editorial.current(s, w, slug)
    if (e.number if e else 1) != number:
        raise HTTPException(409, "Reload the task.")
    doc = editorial.public(slug, e)
    samples = TASKS[slug][4]
    return dict(
        title=doc["title"],
        description=doc["description"],
        starter=doc["starter"],
        example=BUG if slug == "two-sum" else None,
        samples=[dict(input=stdin(a, t), expected=e) for a, t, e in samples],
    )


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid")
    source: str = Field(max_length=32768, pattern=r"^[^\x00]*$")


class Draft(Source):
    number: int = 1
    revision: int


@app.put(prefix + "/sessions/{wid}/draft")
def save(
    wid: str, data: Draft, slug: str = "two-sum", w=Depends(user), s=Depends(database)
):
    if w.id != wid:
        raise HTTPException(404)
    e = editorial.channel(s, w, slug, data.number)
    w = draft(s, w, slug, e)
    if w.revision != data.revision:
        raise HTTPException(409, "Draft changed in another tab.")
    w.source = data.source
    w.revision += 1
    s.commit()
    return {"revision": w.revision}


@app.post(prefix + "/sessions/{wid}/hints")
def hint(
    wid: str,
    level: int,
    guided: bool = False,
    number: int = 1,
    slug: str = "two-sum",
    w=Depends(user),
    s=Depends(database),
):
    if w.id != wid:
        raise HTTPException(404)
    e = editorial.channel(s, w, slug, number)
    w = draft(s, w, slug, e)
    HINTS = editorial.public(slug, e)["hints"]
    base = s.get(Practice, (wid, slug))
    if level == w.hints + 1 and level <= len(HINTS):
        w.hints = level
        w.reveals = [*w.reveals, time.time()]
        base.hints = w.hints
        base.reveals = w.reveals
    s.commit()
    if guided:
        return dict(hints=HINTS[: w.hints], lesson=lessons.guide(slug, w.hints))
    return HINTS[: w.hints]


class Submit(Source):
    number: int = 1
    slug: str = "two-sum"
    session_id: str
    kind: Literal["run", "submit"]


def view(j, s=None, w=None):
    e = s.get(Edition, j.edition) if j.edition and s else None
    live, frozen = editorial.current(s, w, slug_of(j)) if w else (None, False)
    return dict(
        id=j.id,
        slug=slug_of(j),
        title=e.payload["title"] if e else TASKS[slug_of(j)][0],
        version=j.version,
        replaces=j.replaces,
        review_needed=bool(frozen or (live and live.id != j.edition)),
        kind=j.kind,
        status=j.status,
        created=j.created,
        hints=j.hints,
        mode=j.mode,
        result=j.result,
    )


@app.post(prefix + "/submissions", status_code=202)
def enqueue(
    data: Submit, idempotency_key: UUID = Header(), w=Depends(user), s=Depends(database)
):
    return queue(data, idempotency_key, w, s)


def queue(data, idempotency_key, w, s, original=None):

    if data.session_id != w.id:
        raise HTTPException(404)
    jobs = select(Job).filter_by(workspace=w.id)
    old = s.scalar(jobs.filter_by(key=str(idempotency_key)))
    if old:
        if (old.source, old.kind, old.version, old.replaces) != (
            data.source,
            data.kind,
            f"{data.slug}-v{data.number}",
            original.id if original else None,
        ):
            raise HTTPException(409, "Changed request.")
        return view(old, s, w)
    if not runner_ready():
        raise HTTPException(
            503, "Runner offline or checking isolation. Try again shortly."
        )
    if s.get_bind().dialect.name == "postgresql":
        s.execute(text("SELECT pg_advisory_xact_lock(5862026)"))
    if (
        s.scalar(select(func.count()).select_from(Job).where(Job.status != "completed"))
        >= 32
    ):
        raise HTTPException(429, "The judge queue is full. Try again later.")
    if not data.source.strip() or len(data.source.encode()) > 32768:
        raise HTTPException(422, "Use 1–32768 bytes of C++.")
    if (
        s.scalar(jobs.where(Job.status != "completed"))
        or len(s.scalars(jobs.where(Job.created > time.time() - 60)).all()) >= 20
    ):
        raise HTTPException(429, "Wait for the active job or retry in a minute.")
    authorize(s, w, data.slug)
    e = editorial.channel(s, w, data.slug, data.number)
    item = draft(s, w, data.slug, e)
    j = Job(
        workspace=w.id,
        key=str(idempotency_key),
        kind=data.kind,
        source=data.source,
        hints=original.hints if original else item.hints,
        version=editorial.version(data.slug, e),
        edition=e.id if e else None,
        replaces=original.id if original else None,
        mode=MODE,
    )
    s.add(j)
    s.flush()
    if original:
        from cohort import audit

        audit(s, editorial.member(s, w), f"regrade:{original.id}:{j.id}:{e.id}")
    s.commit()
    return view(j, s, w)


class Permission(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    number: int = Field(ge=2)
    allow: Literal[True]


def replacement(s, j):
    return s.scalar(
        select(Job)
        .filter_by(workspace=j.workspace, replaces=j.id)
        .order_by(Job.created.desc())
        .limit(1)
    )


def retryable(job):
    return not job or (
        job.status == "completed"
        and job.result.get("verdict") == "infrastructure_error"
    )


@app.post(prefix + "/submissions/{jid}/regrade", status_code=202)
def regrade(
    jid: str,
    permission: Permission,
    idempotency_key: UUID = Header(),
    w=Depends(user),
    s=Depends(database),
):
    j = s.get(Job, jid)
    if not j or j.workspace != w.id:
        raise HTTPException(404)
    slug = slug_of(j)
    e = editorial.channel(s, w, slug, permission.number)
    if (
        not e
        or j.edition == e.id
        or j.kind != "submit"
        or j.status != "completed"
        or j.mode not in ("docker", "remote")
        or MODE not in ("docker", "remote")
        or not j.source
        or j.result.get("verdict") in ("infrastructure_error", "ungraded")
    ):
        raise HTTPException(409, "This attempt cannot be regraded.")
    newer = replacement(s, j)
    if newer and newer.key == str(idempotency_key) and newer.edition == e.id:
        return view(newer, s, w)
    if not retryable(newer):
        raise HTTPException(409, "Already regraded or queued.")
    return queue(
        Submit(
            slug=slug, session_id=w.id, kind="submit", number=e.number, source=j.source
        ),
        idempotency_key,
        w,
        s,
        j,
    )


@app.get(prefix + "/me/history")
def history(w=Depends(user), s=Depends(database)):
    return [
        view(j, s, w)
        for j in s.scalars(
            select(Job).filter_by(workspace=w.id).order_by(Job.created.desc()).limit(50)
        )
    ]


@app.get(prefix + "/submissions/{jid}")
def result(jid: str, w=Depends(user), s=Depends(database)):
    j = s.get(Job, jid)
    if not j or j.workspace != w.id:
        raise HTTPException(404)
    f = s.get(Feedback, j.id)
    if f and f.status == "pending" and time.time() - f.completed > 5:
        drain(s, s.get(Learning, w.id))
        s.commit()
    if f and f.status == "writing" and time.time() >= f.snapshot["tutor"]["expires"]:
        f.status = "fallback"
        s.commit()
    pending = f and f.status in ("writing", "pending")
    return dict(
        view(j, s, w),
        **correction(s, w, j),
        source=j.source,
        feedback_status="pending" if pending else f.status if f else "skipped",
        feedback=dict(
            source="model" if f.status == "ready" else "template",
            explanation=f.message,
            rating="flagged" if f.rating == "kept" else f.rating,
        )
        if f and f.message and f.rating != "withdrawn" and not pending
        else None,
    )


def correction(s, w, j):
    live, frozen = editorial.current(s, w, slug_of(j))
    old = s.get(Job, j.replaces) if j.replaces else None
    newer = replacement(s, j)
    return dict(
        prior=dict(version=old.version, verdict=old.result["verdict"]) if old else None,
        corrected=newer.id if newer and not retryable(newer) else None,
        statement=editorial.public(
            slug_of(j), s.get(Edition, j.edition) if j.edition else None
        )["description"],
        change=s.get(Edition, j.edition).payload["reason"] if j.edition else None,
        offer=dict(number=live.number, reason=live.payload["reason"])
        if live
        and live.id != j.edition
        and not frozen
        and j.kind == "submit"
        and j.status == "completed"
        and j.source
        and j.mode in ("docker", "remote")
        and j.result["verdict"] not in ("infrastructure_error", "ungraded")
        and retryable(newer)
        else None,
    )


class Consent(BaseModel):
    enabled: bool


@app.put(prefix + "/me/consent")
def consent(choice: Consent, w=Depends(user), s=Depends(database)):
    state = s.get(Learning, w.id)
    if choice.enabled and not state:
        s.add(Learning(workspace=w.id, since=time.time()))
    if not choice.enabled and state:
        withdraw(s, membership(s, w))
        s.execute(delete(Feedback).where(Feedback.workspace == w.id))
        s.execute(delete(Assignment).where(Assignment.workspace == w.id))
        s.delete(state)
    s.commit()
    return {"enabled": choice.enabled}


@app.get(prefix + "/me/profile")
def profile(w=Depends(user), s=Depends(database)):
    state = s.get(Learning, w.id)
    seen = exposures(s, w.id)
    tasks = list(pathways.catalogue(seen))
    m = editorial.member(s, w)
    if m:
        publications = {
            h.slug: h for h in s.scalars(select(Publication).filter_by(cohort=m.cohort))
        }
        tasks = [
            t
            for t in tasks
            if t["slug"] not in publications
            or not publications[t["slug"]].frozen
            or t["slug"] in seen
        ]
        for t in tasks:
            h = publications.get(t["slug"])
            if h and h.live:
                t["title"] = s.get(Edition, h.live).payload["title"]
            if h and h.frozen:
                t["title"] += " (paused)"
    if PILOT:
        tasks = [
            t
            for t in tasks
            if t["slug"] not in NEW
            or (m and t["slug"] in publications and publications[t["slug"]].live)
        ]
    visible = {t["slug"] for t in tasks}
    for t in tasks:
        if t.get("pre") and t["pre"] not in visible:
            t["pre"] = None
    if not state:
        return dict(enabled=False, catalogue=tasks)
    if s.scalar(
        select(Feedback)
        .filter_by(workspace=w.id, status="pending")
        .where(Feedback.completed < time.time() - 5)
    ):
        drain(s, state)
    now = time.time()
    rows = evidence(s, w.id, now)
    report = aggregate(rows, now)
    last = state.reviews[-1] if state.reviews else None
    trace = None
    if last:
        label, question, choices, _, lesson = DIAGNOSTICS[last["tag"]]
        trace = dict(
            **last,
            bank=last["tag"] in QUESTIONS,
            label=label,
            question=question,
            choices=choices,
            lesson=lesson if last["status"] == "failed" else None,
        )
    slots = schedule(s, state, seen, now) + pathways.slots(s, w.id, now)
    if PILOT:
        slots = [
            slot
            for slot in slots
            if not slot.get("topic")
            or (
                slot["slug"]
                and editorial.released(
                    slot["slug"], editorial.current(s, w, slot["slug"])[0]
                )
            )
        ]
    for slot in slots:
        if slot["slug"]:
            e, frozen = editorial.current(s, w, slot["slug"])
            if frozen:
                slot["slug"] = None
            else:
                slot["title"] = editorial.public(slot["slug"], e)["title"]
    path = pathways.next_step(rows) if NEW else None
    if path and trace and trace["bank"]:
        path["patterns"] = [p for p in path["patterns"] if p["tag"] != last["tag"]]
        if last["status"] == "failed":
            for slug in reversed(last["tasks"]):
                m = pathways.META[slug]
                pre = pathways.code_slug(m["pre"])
                if (
                    pre in visible
                    and pathways.META[pre]["difficulty"] == "Easy"
                    and m["difficulty"] != "Easy"
                ):
                    trace["practice"] = pre
                    break
    if path and path.get("next") not in visible:
        path.pop("next", None)
        path.pop("reason", None)
    s.commit()
    return dict(
        enabled=True,
        catalogue=tasks,
        path=path,
        groups=matched_reports(rows, now) if NEW else {},
        since=state.since,
        report=report,
        trace=trace,
        slots=slots,
    )


class Answer(BaseModel):
    choice: int = Field(strict=True, ge=-1, le=2)


@app.post(prefix + "/diagnostics/{rid}/responses")
def answer(rid: str, payload: Answer, w=Depends(user), s=Depends(database)):
    state = s.get(Learning, w.id)
    if not state or not state.reviews or state.reviews[-1]["id"] != rid:
        raise HTTPException(404)
    item = state.reviews[-1]
    if item["status"] == "pending":
        status = (
            "skipped"
            if payload.choice == -1
            else "correct"
            if payload.choice == DIAGNOSTICS[item["tag"]][3]
            else "failed"
        )
        state.reviews = [
            *state.reviews[:-1],
            dict(item, status=status, at=time.time(), choice=payload.choice),
        ]
        if item["tag"] in QUESTIONS:
            if status == "correct":
                now = time.time()
                for j, f in evidence(s, w.id, now):
                    slug = slug_of(j)
                    if (
                        slug in item["tasks"]
                        and slug in NEW
                        and TASKS[slug][1] == "direct"
                        and f.completed >= item["at"]
                        and j.kind == "submit"
                        and j.mode != "fake"
                        and j.result["verdict"] == "accepted"
                    ):
                        pathways.assign_followup(s, state, slug, j.id, now)
            s.commit()
            return status
        s.execute(
            delete(Assignment).where(
                Assignment.workspace == w.id,
                Assignment.slug.in_(ORIGINAL),
                Assignment.opened.is_(None),
            )
        )
        schedule(s, state, exposures(s, w.id), time.time())
        s.commit()
    elif item["choice"] != payload.choice:
        raise HTTPException(409, "Already answered")
    return state.reviews[-1]["status"]


@app.put(prefix + "/submissions/{jid}/rating")
def rate(
    jid: str,
    rating: Literal["helpful", "flagged"],
    w=Depends(user),
    s=Depends(database),
):
    f = s.get(Feedback, jid)
    if not f or f.workspace != w.id or not f.message or f.rating == "withdrawn":
        raise HTTPException(404)
    f.rating = rating
    s.commit()
    return rating


app.include_router(routes(database, user))


if PILOT:
    from fastapi.exceptions import RequestValidationError

    @app.exception_handler(RequestValidationError)
    async def bad_input(request, exc):
        return JSONResponse({"detail": "Check the input format and length."}, 422)

    app.include_router(accounts.routes(database))
