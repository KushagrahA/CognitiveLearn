"""HTTPS-only pilot. Server-side membership and revocation on every request."""

import os, time, secrets, threading, hmac
from collections import deque
from urllib.parse import urlsplit
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, Request, Response, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update, delete
from class_models import Family, Refresh, Member, Study
import study
from store import Workspace, uid
from cohort import digest, audit
from problem import START

ORIGIN = os.environ["WEB_ORIGIN"]
HOST = urlsplit(ORIGIN).hostname
SIGN = os.environ["JWT_SECRET"]
if not ORIGIN.startswith("https://") or not HOST or len(SIGN) < 48:
    raise RuntimeError("Configure pilot HTTPS origin and signing key")
ph = PasswordHasher(parallelism=2)
dummy = ph.hash(secrets.token_hex(32))
slots = threading.BoundedSemaphore(2)
lock = threading.Lock()
rates = {}
COOKIE = "__Host-cl-refresh"
CSRF = "__Host-cl-csrf"
DENIED = "Check the class, alias and credentials."


def limit(key, maximum):
    now = time.monotonic()
    with lock:
        if len(rates) > 4096:
            for k in list(rates):
                if rates[k][-1] <= now - 60:
                    del rates[k]
            if len(rates) > 4096:
                raise HTTPException(429, "Try again later.")
        history = rates.setdefault(key, deque())
        while history and history[0] <= now - 60:
            history.popleft()
        if len(history) >= maximum:
            raise HTTPException(429, "Try again in one minute.")
        history.append(now)


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    cohort: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9_]{0,39}$")
    alias: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9_]{0,39}$")
    password: str = Field(min_length=12, max_length=128)


class Enrollment(Credentials):
    code: str = Field(min_length=32, max_length=90)


def csrf(fid):
    return hmac.digest(SIGN.encode(), ("csrf:" + fid).encode(), "sha256").hex()


def mint(s, m, f, response):
    now = int(time.time())
    token = secrets.token_urlsafe(48)
    s.add(Refresh(digest=digest(token), family=f.id))
    access = jwt.encode(
        dict(
            sub=m.id,
            sid=f.id,
            iss=ORIGIN,
            aud="cognitive-web",
            iat=now,
            exp=min(now + 300, int(f.expires)),
        ),
        SIGN,
        algorithm="HS256",
    )
    s.commit()
    for name, value in [(COOKIE, token), (CSRF, csrf(f.id))]:
        response.set_cookie(
            name,
            value,
            secure=True,
            httponly=name == COOKIE,
            samesite="strict",
            max_age=int(f.expires) - now,
            path="/",
        )
    return dict(access=access, alias=m.alias, role=m.role, device=f.id)


def active(s, fid, mid):
    f = s.get(Family, fid)
    if not f or f.member != mid or f.revoked or f.expires <= time.time():
        raise HTTPException(401)
    m = s.get(Member, mid)
    if not m or m.revoked:
        raise HTTPException(401)
    return m


def identity(request, s):
    try:
        scheme, token = request.headers.get("authorization", "").split(" ", 1)
        if scheme != "Bearer":
            raise ValueError()
        claims = jwt.decode(
            token,
            SIGN,
            algorithms=["HS256"],
            issuer=ORIGIN,
            audience="cognitive-web",
            options={"require": ["sub", "sid", "exp", "iat", "iss", "aud"]},
        )
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(401)
    m = active(s, claims["sid"], claims["sub"])
    limit(("account", m.id), 180)
    return m


def authenticate(request, body, response, s, register):
    limit(("ip", request.headers.get("x-real-ip", "local")), 60)
    limit(("user", body.cohort, body.alias), 8)
    if not slots.acquire(False):
        raise HTTPException(429, "Try again shortly.")
    try:
        m = s.scalar(
            select(Member)
            .filter_by(cohort=body.cohort, alias=body.alias, revoked=None)
            .with_for_update()
        )
        if register:
            if (
                not m
                or not m.invitation
                or m.expires <= time.time()
                or not secrets.compare_digest(digest(body.code), m.invitation)
            ):
                raise HTTPException(401, DENIED)
            plan = s.get(Study, m.cohort)
            if plan and not study.collecting(plan) and not m.workspace:
                raise HTTPException(401, DENIED)
            if m.role == "student" and not study.enrollment_open():
                raise HTTPException(403, "Student registration is closed.")
            if m.role == "student" and not m.workspace:
                w = Workspace(owner=digest(secrets.token_hex(32)), source=START)
                s.add(w)
                s.flush()
                m.workspace = w.id
            m.password_hash = ph.hash(body.password)
            m.invitation = None
            s.execute(
                update(Family).where(Family.member == m.id).values(revoked=time.time())
            )
            audit(s, m, "activate")
        else:
            try:
                ph.verify((m.password_hash if m else None) or dummy, body.password)
            except VerificationError:
                raise HTTPException(401, DENIED)
            if not m or not m.password_hash:
                raise HTTPException(401, DENIED)
        s.execute(delete(Family).where(Family.expires < time.time()))
        f = Family(
            id=uid(),
            member=m.id,
            expires=time.time() + (86400 * 7 if m.role == "student" else 28800),
        )
        s.add(f)
        audit(s, m, "login")
        s.flush()
        return mint(s, m, f, response)
    finally:
        slots.release()


def routes(database):
    router = APIRouter(prefix="/api/v1/auth")

    @router.post("/register")
    def register(
        body: Enrollment, request: Request, response: Response, s=Depends(database)
    ):
        return authenticate(request, body, response, s, True)

    @router.post("/login")
    def login(
        body: Credentials, request: Request, response: Response, s=Depends(database)
    ):
        return authenticate(request, body, response, s, False)

    def session(request, s):
        limit(("rotate", request.headers.get("x-real-ip", "local")), 240)
        r = s.get(
            Refresh, digest(request.cookies.get(COOKIE, "")), with_for_update=True
        )
        if not r:
            raise HTTPException(401)
        if request.headers.get("x-csrf") != csrf(r.family):
            raise HTTPException(403)
        f = s.get(Family, r.family, with_for_update=True)
        if not f or f.revoked or f.expires <= time.time():
            raise HTTPException(401)
        if r.used:
            f.revoked = time.time()
            s.commit()
            raise HTTPException(401)
        r.used = time.time()
        return f

    @router.post("/refresh")
    def rotate(request: Request, response: Response, s=Depends(database)):
        f = session(request, s)
        return mint(s, active(s, f.id, f.member), f, response)

    @router.post("/logout")
    def logout(request: Request, response: Response, s=Depends(database)):
        f = session(request, s)
        f.revoked = time.time()
        s.commit()
        for name in [COOKIE, CSRF]:
            response.delete_cookie(
                name, path="/", secure=True, httponly=name == COOKIE, samesite="strict"
            )
        return {"ok": True}

    return router
