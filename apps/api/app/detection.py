import re
import time

from sqlalchemy import select

from .db import Agent, Event, Incident, Investigation, uid
from .schemas import Batch

# Discard the whole line when a known sensitive field appears.
sensitive = re.compile(
    r"(?i)password|passwd|bearer|authorization|cookie|secret|token|api[-_ ]?key|private key|://[^/ ]+@|[A-Za-z0-9_+/=-]{40,}"
)


def redact(line: str) -> str:
    return "[redacted]" if sensitive.search(line) else line


def note(db, i, message):
    db.add(Event(workspace_id=i.workspace_id, incident_id=i.id, message=message))


def queue(db, i, a):
    run = Investigation(
        id=uid(),
        workspace_id=i.workspace_id,
        incident_id=i.id,
        snapshot=dict(
            history=a.history[-60:],
            containers=a.containers,
            logs=a.logs,
            kind=i.kind,
            title=i.title,
            severity=i.severity,
            hostname=a.hostname,
        ),
    )
    db.add(run)
    note(db, i, "Investigation queued")
    db.flush()
    return run


def create(db, a, kind, title, severity, subject=""):
    key = f"{a.id}:{kind}:{subject}"
    if db.scalar(
        select(Incident)
        .filter_by(workspace_id=a.workspace_id, fingerprint=key)
        .where(Incident.status != "resolved")
    ):
        return None
    i = Incident(
        id=uid(),
        workspace_id=a.workspace_id,
        agent_id=a.id,
        title=title,
        severity=severity,
        kind=kind,
        fingerprint=key,
    )
    db.add(i)
    db.flush()
    note(db, i, "Reported by operator" if kind == "manual" else "Detected by threshold rule")
    return queue(db, i, a)


def ingest(db, a: Agent, b: Batch) -> list[str]:
    a.last_heartbeat_at = time.time()
    if a.history and b.observed_at <= a.history[-1]["at"]:
        return []
    a.history = [*a.history[-359:], dict(at=b.observed_at, **b.metrics.model_dump())]
    a.logs = [redact(line) for line in b.logs]
    previous = {c["name"]: c for c in a.containers}
    if b.containers is not None:
        a.containers = [c.model_dump() for c in b.containers]
    alerts = []
    for key, label, limit in (("cpu", "CPU", 90), ("ram", "memory", 90), ("disk", "disk", 95)):
        value = getattr(b.metrics, key)
        if value >= limit:
            alerts.append(
                create(db, a, key, f"High {label} usage", "critical" if value >= 95 else "high")
            )
    for c in b.containers or []:
        before = previous.get(c.name)
        if c.state in ("dead", "exited") and (not before or before["state"] != c.state):
            alerts.append(
                create(db, a, "crash", f"Container stopped · {c.name}", "critical", c.name)
            )
        elif c.state == "restarting" or (before and c.restarts > before["restarts"]):
            if b.metrics.ram < 90:
                alerts.append(
                    create(db, a, "restart", f"Container restarted · {c.name}", "medium", c.name)
                )
    return [r.id for r in alerts if r]
