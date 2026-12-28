from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    JSON,
    ForeignKey,
    UniqueConstraint,
)
from store import Base, uid


class Member(Base):
    __tablename__ = "class_members"
    __table_args__ = (UniqueConstraint("cohort", "alias"),)
    id = Column(String, primary_key=True, default=uid)
    cohort = Column(String, nullable=False, index=True)
    alias = Column(String, nullable=False)
    role = Column(String, nullable=False)
    workspace = Column(String, ForeignKey("workspaces.id"), unique=True)
    password_hash = Column(String)
    invitation = Column(String, unique=True)
    expires = Column(Float)
    session = Column(String, unique=True)
    until = Column(Float)
    revoked = Column(Float)
    shared = Column(Float)
    research = Column(Float)
    complexity_since = Column(Float)
    suggestion = Column(String)
    split = Column(String)
    review_after = Column(Integer, nullable=False, server_default="2")


class Window(Base):
    __tablename__ = "review_windows"
    id = Column(String, primary_key=True, default=uid)
    member = Column(String, ForeignKey("class_members.id"), unique=True, nullable=False)
    cutoff = Column(Float, nullable=False)
    packet = Column(JSON, nullable=False)
    votes = Column(JSON, nullable=False, default=list)
    decision = Column(JSON)


class Audit(Base):
    __tablename__ = "class_audit"
    id = Column(String, primary_key=True, default=uid)
    actor = Column(String, nullable=False)
    event = Column(String, nullable=False)
    at = Column(Float, nullable=False)


class Family(Base):
    __tablename__ = "auth_families"
    id = Column(String, primary_key=True, default=uid)
    member = Column(String, ForeignKey("class_members.id"), index=True, nullable=False)
    expires = Column(Float, nullable=False)
    revoked = Column(Float)


class Refresh(Base):
    __tablename__ = "auth_refresh"
    digest = Column(String, primary_key=True)
    family = Column(
        String, ForeignKey("auth_families.id", ondelete="CASCADE"), nullable=False
    )
    used = Column(Float)


class Study(Base):
    __tablename__ = "studies"
    cohort = Column(String, primary_key=True)
    allocation = Column(JSON, nullable=False)
    created = Column(Float, nullable=False)
    opened = Column(Float)
    deadline = Column(Float)
    terms = Column(String)
    reference = Column(String)
