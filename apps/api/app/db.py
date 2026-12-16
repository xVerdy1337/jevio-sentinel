import os
import time
from uuid import uuid4

from dotenv import load_dotenv
from sqlalchemy import JSON, ForeignKey, Index, String, create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Mapped, sessionmaker
from sqlalchemy.orm import mapped_column as col

load_dotenv()
url = os.getenv("DATABASE_URL", "sqlite:///sentinel.db")
engine = create_engine(url, pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)

if url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def sqlite_init(conn, record):
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=10000")
        conn.execute("PRAGMA journal_mode=WAL")


def uid() -> str:
    return str(uuid4())


class Base(DeclarativeBase):
    id: Mapped[str] = col(String(64), primary_key=True, default=uid)
    created_at: Mapped[float] = col(default=time.time)


class Workspace(Base):
    __tablename__ = "workspaces"
    name: Mapped[str]


class Scoped(Base):
    __abstract__ = True
    workspace_id: Mapped[str] = col(ForeignKey("workspaces.id"), index=True)


class User(Scoped):
    __tablename__ = "users"
    username: Mapped[str] = col(unique=True)
    password_hash: Mapped[str]
    role: Mapped[str] = col(default="admin")


class Login(Scoped):
    __tablename__ = "sessions"
    user_id: Mapped[str] = col(ForeignKey("users.id"))
    expires: Mapped[float]


class Token(Scoped):
    __tablename__ = "enrollment_tokens"
    expires: Mapped[float]


class Agent(Scoped):
    __tablename__ = "agents"
    hostname: Mapped[str]
    platform: Mapped[str]
    architecture: Mapped[str]
    agent_version: Mapped[str]
    credential_hash: Mapped[str | None]
    last_heartbeat_at: Mapped[float] = col(default=time.time)
    demo: Mapped[bool] = col(default=False)
    removed: Mapped[bool] = col(default=False)
    history: Mapped[list] = col(JSON, default=list)
    containers: Mapped[list] = col(JSON, default=list)
    logs: Mapped[list] = col(JSON, default=list)


class Incident(Scoped):
    __tablename__ = "incidents"
    agent_id: Mapped[str] = col(ForeignKey("agents.id"))
    title: Mapped[str]
    severity: Mapped[str]
    kind: Mapped[str]
    status: Mapped[str] = col(default="open")
    fingerprint: Mapped[str]
    resolved_at: Mapped[float | None]
    __table_args__ = (
        Index(
            "open_fingerprint",
            "workspace_id",
            "fingerprint",
            unique=True,
            sqlite_where=text("status != 'resolved'"),
            postgresql_where=text("status != 'resolved'"),
        ),
    )


class Event(Scoped):
    __tablename__ = "incident_events"
    incident_id: Mapped[str] = col(ForeignKey("incidents.id"), index=True)
    message: Mapped[str]


class Investigation(Scoped):
    __tablename__ = "investigations"
    incident_id: Mapped[str] = col(ForeignKey("incidents.id"), index=True)
    status: Mapped[str] = col(default="queued")
    current_stage: Mapped[str] = col(default="Triage")
    completed_at: Mapped[float | None]
    updated_at: Mapped[float] = col(default=time.time)
    snapshot: Mapped[dict] = col(JSON)
    report: Mapped[dict] = col(JSON, default=dict)
    approved_at: Mapped[float | None]


class Execution(Scoped):
    __tablename__ = "agent_executions"
    investigation_id: Mapped[str] = col(ForeignKey("investigations.id"), index=True)
    agent_type: Mapped[str]
    output: Mapped[dict] = col(JSON)
    model: Mapped[str]
    token_usage: Mapped[dict] = col(JSON)
    duration_ms: Mapped[int]


class Runbook(Scoped):
    __tablename__ = "runbooks"
    title: Mapped[str]
    steps: Mapped[list] = col(JSON)
    kind: Mapped[str] = col(default="custom")


class Audit(Scoped):
    __tablename__ = "audit_log"
    actor: Mapped[str]
    action: Mapped[str]
    target: Mapped[str]
