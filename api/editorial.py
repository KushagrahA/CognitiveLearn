"""Cohort-specific review. Only built-in checkers and bounded declarative inputs."""

import hashlib, json, re
from typing import Literal
from fastapi import Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, text
from class_models import Member, Study
from store import Publication, Edition, PILOT
from problem import TASKS, NEW, starter, task_hints, private_cases, stdin, check
import bank, lessons


class Document(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)
    title: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=12, max_length=4000)
    starter: str = Field(min_length=10, max_length=12000)
    hints: list[str] = Field(min_length=3, max_length=3)
    reason: str = Field(min_length=8, max_length=450)
    extra: list[str] = Field(max_length=4)


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    action: Literal[
        "save", "test", "submit", "approve", "reject", "publish", "freeze", "discard"
    ]
    generation: int = Field(ge=0)
    document: Document | None = None
    note: str = Field(default="", max_length=450)
    revision: int | None = None


def base(slug):
    return dict(
        title=TASKS[slug][0],
        description=TASKS[slug][3],
        starter=starter(slug),
        hints=task_hints(slug),
        reason="",
        extra=[],
    )


def public(slug, edition=None):
    doc = edition.payload if edition else base(slug)
    return {k: doc[k] for k in ("title", "description", "starter", "hints", "reason")}


def sample_rows(slug):
    return [dict(input=stdin(a, t), expected=e) for a, t, e in TASKS[slug][4]]


def clean(value):
    if re.search(
        r"[\x00-\x08\x0b\x0c\x0e-\x1f]|-----BEGIN .*PRIVATE KEY|AGE-SECRET-KEY-|gh[pousr]_[\w-]{28,}|sk-[\w-]{32,}|AKIA[A-Z0-9]{16}",
        value,
    ):
        raise HTTPException(422, "Remove sensitive or invalid text.")


def parse(slug, raw):
    if len(raw.encode()) > 1024 or not raw.isascii() or len(raw.split()) > 160:
        raise ValueError
    if "_" in raw and not all("_" not in tok or tok == "_" for tok in raw.split()):
        raise ValueError
    if slug in NEW:
        k = bank.META[slug]["code"]
        bank.validate_input(k, raw)
        # The author oracles for these small teaching suites use exhaustive search.
        if k in ("D03", "D04", "D08", "G06", "R06") and int(raw.split()[0]) > (
            7 if k in ("G06", "R06") else 12
        ):
            raise ValueError
        return raw.strip() + "\n", str(bank.reference(k, raw))
    n, t, *a = map(int, raw.split())
    lo = 0 if slug in ("pair-budget", "relay") else -(10**9)
    if (
        n != len(a)
        or not 0 <= n <= 100
        or not all(lo <= x <= 10**9 for x in a + [t])
        or (TASKS[slug][2] == "gap" and t < 0)
    ):
        raise ValueError
    return a, t


def solve_pair(a, t, rule):
    seen = {}
    for i, x in enumerate(a):
        for v in (
            (x - t, x + t) if rule == "gap" else ((2 if rule == "mean" else 1) * t - x,)
        ):
            if v in seen:
                return f"{seen[v]} {i}"
        seen[x] = i
    return "NONE"


def verify(slug, payload):
    d = Document.model_validate(payload)
    for v in [d.title, d.description, d.starter, d.reason, *d.hints, *d.extra]:
        clean(v)
    if len(payload["starter"].encode()) > 12000:
        raise ValueError
    if not all(3 <= len(h) <= 500 for h in d.hints) or not re.search(
        r"\bmain\s*\(", d.starter
    ):
        raise ValueError
    rule = TASKS[slug][2]
    samples = TASKS[slug][4]
    hidden = private_cases(slug)
    extras = [parse(slug, v) for v in d.extra]
    suite = [(a, t) for a, t, _ in samples] + hidden + extras
    if len(suite) > 12 or len({" ".join(stdin(a, t).split()) for a, t in suite}) != len(
        suite
    ):
        raise ValueError
    for a, t, e in samples:
        if check(a, t, e, rule) != "accepted":
            raise ValueError
    for a, t in suite:
        answer = (
            str(bank.reference(bank.META[slug]["code"], a))
            if slug in NEW
            else solve_pair(a, t, rule)
        )
        if (
            check(a, t, answer, rule) != "accepted"
            or check(a, t, answer + " invalid", rule) == "accepted"
        ):
            raise ValueError
    return hashlib.sha256(
        json.dumps(
            [slug, payload, samples, hidden, extras, rule], sort_keys=True
        ).encode()
    ).hexdigest()


def tests(slug, edition):
    if edition is None:
        return private_cases(slug)
    if (
        edition.slug != slug
        or edition.phase != "published"
        or verify(slug, edition.payload) != edition.fingerprint
    ):
        raise ValueError("Invalid revision")
    return private_cases(slug) + [parse(slug, v) for v in edition.payload["extra"]]


def member(s, w):
    if not w:
        return None
    return s.scalar(
        select(Member).filter_by(workspace=w.id, role="student", revoked=None)
    )


def current(s, w, slug, lock=False):
    m = member(s, w)
    if not m:
        return None, False
    h = s.get(Publication, (m.cohort, slug), with_for_update=lock)
    if not h:
        return None, False
    e = s.get(Edition, h.live) if h.live else None
    if h.live and (
        not e or e.phase != "published" or e.cohort != m.cohort or e.slug != slug
    ):
        raise HTTPException(409, "Publication unavailable.")
    return e, bool(h.frozen)


def version(slug, e):
    return f"{slug}-v{e.number if e else 1}"


def released(slug, e):
    return not PILOT or slug not in NEW or e is not None


def channel(s, w, slug, expected):
    e, frozen = current(s, w, slug, True)
    if not released(slug, e):
        raise HTTPException(404)
    if frozen:
        raise HTTPException(409, "This task is paused for review.")
    if expected != (e.number if e else 1):
        raise HTTPException(
            409, "Problem version changed. Keep a copy of your draft and reload."
        )
    return e


def routes(router, staff, database, audit):
    def access(m, slug):
        if m.role not in ("instructor", "reviewer"):
            raise HTTPException(403)
        if slug not in TASKS:
            raise HTTPException(404)

    @router.get("/problems/{slug}/versions/{number}")
    def historic(slug: str, number: int, m=Depends(staff), s=Depends(database)):
        access(m, slug)
        if number == 1:
            return base(slug)
        e = s.scalar(
            select(Edition).filter_by(cohort=m.cohort, slug=slug, number=number)
        )
        if not e:
            raise HTTPException(404)
        return e.payload

    @router.get("/problems/{slug}")
    def studio(slug: str, m=Depends(staff), s=Depends(database)):
        access(m, slug)
        h = s.get(Publication, (m.cohort, slug))
        live = s.get(Edition, h.live) if h and h.live else None
        items = list(
            s.scalars(
                select(Edition)
                .filter_by(cohort=m.cohort, slug=slug)
                .order_by(Edition.number.desc())
                .limit(50)
            )
        )

        def summary(e):
            return dict(
                number=e.number,
                status=e.phase,
                author=s.get(Member, e.author).alias,
                reviewer=s.get(Member, e.reviewer).alias if e.reviewer else None,
                note=e.note,
                reason=e.payload["reason"],
                at=e.created,
                mine=e.author == m.id,
            )

        draft = (
            items[0]
            if items and items[0].phase in ("draft", "tested", "review", "approved")
            else None
        )
        awaiting = set(
            s.scalars(select(Edition.slug).filter_by(cohort=m.cohort, phase="review"))
        )
        return dict(
            tasks=[
                dict(slug=k, title=v[0], purpose=v[1], awaiting=k in awaiting)
                for k, v in TASKS.items()
            ],
            generation=h.generation if h else 0,
            frozen=bool(h and h.frozen),
            locked=bool(s.get(Study, m.cohort)),
            active=live.number if live else 1,
            pending_review=not released(slug, live),
            lesson=lessons.guide(slug, 3),
            published=live.payload if live else base(slug),
            draft=summary(draft) if draft else None,
            document=draft.payload if draft else live.payload if live else base(slug),
            samples=sample_rows(slug),
            private=[stdin(a, t) for a, t in private_cases(slug)],
            history=[summary(e) for e in items],
        )

    @router.post("/problems/{slug}")
    def change(slug: str, body: Change, m=Depends(staff), s=Depends(database)):
        access(m, slug)
        if s.get(Study, m.cohort):
            raise HTTPException(409, "Study content is pinned.")
        if s.get_bind().dialect.name == "postgresql":
            s.execute(text("SELECT pg_advisory_xact_lock(5862027)"))
        h = s.get(Publication, (m.cohort, slug), with_for_update=True)
        if not h:
            h = Publication(cohort=m.cohort, slug=slug)
            s.add(h)
            s.flush()
        if h.generation != body.generation:
            raise HTTPException(409, "The revision changed. Refresh before continuing.")
        last = s.scalar(
            select(Edition)
            .filter_by(cohort=m.cohort, slug=slug)
            .order_by(Edition.number.desc())
            .limit(1)
        )
        d = (
            last
            if last and last.phase in ("draft", "tested", "review", "approved")
            else None
        )
        action = body.action
        clean(body.note)
        if body.revision != (d.number if d else None):
            raise HTTPException(409, "Revision mismatch.")
        if action in ("approve", "reject", "publish", "freeze"):
            if m.role != "reviewer" or (d and action != "freeze" and d.author == m.id):
                raise HTTPException(403)
        elif d and d.author != m.id:
            raise HTTPException(403)

        def need(*states):
            if not d or d.phase not in states:
                raise HTTPException(409, "Invalid review stage.")

        def checked(payload):
            try:
                return verify(slug, payload)
            except (
                ValueError,
                TypeError,
                IndexError,
                AssertionError,
                KeyError,
                OverflowError,
            ):
                raise HTTPException(
                    422,
                    "Check the starter, hints and test input. Use unique cases within the 12-case budget.",
                ) from None

        if action == "save":
            if not body.document:
                raise HTTPException(422)
            if d:
                need("draft", "tested")
            payload = body.document.model_dump()
            fingerprint = checked(payload)
            if d:
                d.phase = "superseded"
            d = Edition(
                cohort=m.cohort,
                slug=slug,
                number=last.number + 1 if last else 2,
                author=m.id,
                phase="draft",
                payload=payload,
                fingerprint=fingerprint,
            )
            s.add(d)
            s.flush()
        elif action == "freeze":
            if h.frozen:
                raise HTTPException(409)
            h.frozen = 1
        elif action == "discard":
            need("draft", "tested", "review")
            d.phase = "discarded"
        elif action == "reject":
            need("review", "approved")
            if len(body.note.strip()) < 8:
                raise HTTPException(422, "Explain the requested changes.")
            d.phase = "rejected"
            d.reviewer = m.id
            d.note = body.note
        else:
            status, target = {
                "test": ("draft", "tested"),
                "submit": ("tested", "review"),
                "approve": ("review", "approved"),
                "publish": ("approved", "published"),
            }[action]
            need(status)
            if checked(d.payload) != d.fingerprint:
                raise HTTPException(409, "Fixtures changed. Create a new revision.")
            if action == "approve":
                if len(body.note.strip()) < 8:
                    raise HTTPException(422, "Record the independent review.")
                d.reviewer = m.id
                d.note = body.note
            if action == "publish":
                reviewer = s.get(Member, d.reviewer)
                author = s.get(Member, d.author)
                if (
                    not reviewer
                    or reviewer.revoked
                    or reviewer.role != "reviewer"
                    or reviewer.cohort != m.cohort
                    or reviewer.id == d.author
                    or not author
                    or author.revoked
                    or author.cohort != m.cohort
                    or author.role not in ("reviewer", "instructor")
                ):
                    raise HTTPException(403)
                h.live = d.id
                h.frozen = 0
            d.phase = target
        h.generation += 1
        audit(
            s,
            m,
            f"content:{action}:{slug}:{h.live or 'v1' if action == 'freeze' else d.id}",
        )
        s.commit()
        return {"ok": True}
