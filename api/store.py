from pathlib import Path
import os
import time
import uuid
from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    JSON,
    UniqueConstraint,
    create_engine,
)
from sqlalchemy.orm import declarative_base, sessionmaker


def uid():
    return str(uuid.uuid4())


db = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///practice.sqlite"), pool_pre_ping=True
)
Session = sessionmaker(db, expire_on_commit=False)
Base = declarative_base()


class Workspace(Base):
    __tablename__ = "workspaces"
    id = Column(String, primary_key=True, default=uid)
    owner = Column(String, unique=True, nullable=False)
    revision = Column(Integer, default=0)
    source = Column(String, nullable=False)
    hints = Column(Integer, default=0)


class Job(Base):
    __tablename__ = "attempts"
    __table_args__ = (UniqueConstraint("workspace", "key"),)
    id = Column(String, primary_key=True, default=uid)
    workspace = Column(String, nullable=False, index=True)
    key = Column(String, nullable=False)
    kind = Column(String, nullable=False)
    source = Column(String, nullable=False)
    version = Column(String, default="two-sum-v1")
    edition = Column(String)
    replaces = Column(String, index=True)
    hints = Column(Integer)
    created = Column(Float, default=lambda: time.time())
    mode = Column(String)
    status = Column(String, default="queued")
    attempts = Column(Integer, default=0)
    lease = Column(String)
    available = Column(Float, default=lambda: time.time())
    receipts = Column(JSON, default=dict)
    result = Column(JSON)
    tag = Column(String)


MODE = os.getenv("JUDGE_MODE", "fake")
PILOT = os.getenv("APP_ENV") == "pilot"
if PILOT:
    if MODE not in ("locked", "remote") or db.dialect.name != "postgresql":
        raise RuntimeError(
            "Pilot requires private PostgreSQL and a supported grading mode."
        )
elif os.getenv("APP_ENV", "local") not in ("local", "test") or MODE not in (
    "docker",
    "remote",
    "fake",
):
    raise RuntimeError("This demo is restricted to local use.")
if MODE == "remote" and os.getenv("RUNNER_VERIFIED") != "yes":
    raise RuntimeError("Verify runner isolation before enabling remote judging.")

HEARTBEAT = Path(__file__).parent / ".runner-ready"


def pulse(name):
    if PILOT and MODE == "remote":
        Path("/pulse", name).touch()


def runner_ready():
    if PILOT:
        try:
            return MODE == "remote" and all(
                -1 <= time.time() - Path("/pulse", name).stat().st_mtime < 12
                for name in ("judge", "feedback")
            )
        except OSError:
            return False
    if MODE != "docker":
        return True
    try:
        return time.time() - HEARTBEAT.stat().st_mtime < 75
    except FileNotFoundError:
        return False


class Practice(Base):
    __tablename__ = "practice"
    workspace = Column(String, primary_key=True)
    slug = Column(String, primary_key=True)
    source = Column(String, nullable=False)
    revision = Column(Integer, default=0)
    hints = Column(Integer, default=0)
    opened = Column(Float, default=lambda: time.time())
    reveals = Column(JSON, default=list)


class Learning(Base):
    __tablename__ = "learning"
    workspace = Column(String, primary_key=True)
    since = Column(Float, nullable=False)
    policy = Column(String, default="practice-v1")
    reviews = Column(JSON, default=list)


class Feedback(Base):
    __tablename__ = "feedback"
    attempt = Column(String, primary_key=True)
    workspace = Column(String, index=True, nullable=False)
    completed = Column(Float, nullable=False)
    status = Column(String, default="pending")
    snapshot = Column(JSON)
    message = Column(String)
    rating = Column(String)
    review = Column(JSON)


class Assignment(Base):
    __tablename__ = "assignments"
    workspace = Column(String, primary_key=True)
    purpose = Column(String, primary_key=True)
    slug = Column(String, primary_key=True)
    version = Column(String, nullable=False)
    trigger = Column(String, nullable=False)
    instructed = Column(Float, nullable=False)
    due = Column(Float, nullable=False)
    opened = Column(Float)
    completed = Column(Float)


class Edition(Base):
    __tablename__ = "editions"
    __table_args__ = (UniqueConstraint("cohort", "slug", "number"),)
    id = Column(String, primary_key=True, default=uid)
    cohort = Column(String, nullable=False)
    slug = Column(String, nullable=False)
    number = Column(Integer, nullable=False)
    author = Column(String, nullable=False)
    phase = Column(String, nullable=False)
    payload = Column(JSON, nullable=False)
    fingerprint = Column(String, nullable=False)
    reviewer = Column(String)
    note = Column(String)
    created = Column(Float, nullable=False, default=time.time)


class Publication(Base):
    __tablename__ = "publications"
    cohort = Column(String, primary_key=True)
    slug = Column(String, primary_key=True)
    live = Column(String)
    frozen = Column(Integer, default=0, nullable=False)
    generation = Column(Integer, default=0, nullable=False)
