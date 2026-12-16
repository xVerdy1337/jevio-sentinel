import math
import os
import random
import time

from argon2 import PasswordHasher
from sqlalchemy import select

from .db import (
    Agent,
    Event,
    Execution,
    Incident,
    Investigation,
    Runbook,
    Session,
    User,
    Workspace,
    uid,
)
from .detection import ingest
from .schemas import Batch
from .workflow import BOOKS, process

hasher = PasswordHasher()


def init():
    with Session.begin() as db:
        if db.scalar(select(User)):
            return
        password = os.getenv("ADMIN_PASSWORD", "")
        if not 12 <= len(password) <= 512:
            raise RuntimeError("Set ADMIN_PASSWORD to 12–512 characters before first startup.")
        w = Workspace(id=uid(), name="Sentinel")
        db.add(w)
        db.flush()
        db.add(User(workspace_id=w.id, username="admin", password_hash=hasher.hash(password)))
        for kind, (title, steps) in BOOKS.items():
            db.add(Runbook(workspace_id=w.id, kind=kind, title=title, steps=steps))


def seed(workspace):
    rng = random.Random(23)
    runs: list[tuple[str, float]] = []
    now = time.time()
    with Session.begin() as db:
        if db.scalar(select(Agent).filter_by(workspace_id=workspace, demo=True)):
            return
        for n, name in enumerate(
            ["api-prod-01", "worker-02", "db-primary", "edge-proxy", "cache-01", "web-prod-02"]
        ):
            a = Agent(
                id=uid(),
                workspace_id=workspace,
                hostname=name,
                platform="linux",
                architecture="amd64",
                agent_version="0.1.0",
                demo=True,
            )
            db.add(a)
            db.flush()
            services = ["api-service", "queue-worker", "postgres", "nginx", "redis", "web"]
            for t in range(61):
                cpu = 32 + 12 * math.sin(t / 4 + n) + rng.uniform(-9, 9)
                ram = 48 + 7 * math.sin(t / 9 + n) + rng.uniform(-3, 3)
                logs = []
                if n == 0:
                    ram = min(96, ram + max(0, t - 35) * 2.6)
                    if ram >= 90:
                        logs = [
                            "api-service ERROR out of memory",
                            "api-service ERROR request interrupted",
                        ]
                if n == 1 and t >= 54:
                    logs = [
                        "queue-worker ERROR connection refused",
                        "queue-worker process exited with code 1",
                    ]
                if n == 2 and t >= 48:
                    cpu = 92 + rng.random() * 2
                containers = [
                    dict(
                        name=services[n],
                        image=services[n] + ":1.4",
                        state="exited" if n == 1 and t >= 54 else "running",
                        restarts=3 if logs and n == 0 else 0,
                    ),
                    dict(name="exporter", image="exporter:2.0", state="running", restarts=0),
                ]
                stamp = now - (60 - t) * 60
                ids = ingest(
                    db,
                    a,
                    Batch.model_validate(
                        dict(
                            observed_at=stamp,
                            metrics=dict(
                                cpu=round(cpu, 1),
                                ram=round(ram, 1),
                                disk=35 + n * 5,
                                rx_bytes=4000000 + t * 4096,
                                tx_bytes=1000000 + t * 1024,
                            ),
                            containers=containers,
                            logs=logs,
                        )
                    ),
                )
                runs.extend((rid, stamp) for rid in ids)
    for rid, stamp in runs:
        process(rid, use_model=False)
        with Session.begin() as db:
            r = db.get(Investigation, rid)
            assert r
            i = db.get(Incident, r.incident_id)
            assert i
            i.created_at = r.created_at = stamp
            r.completed_at = stamp + 2
            for e in db.scalars(select(Event).filter_by(incident_id=i.id)):
                e.created_at = stamp + (
                    2 if "completed" in e.message else 0.1 if "queued" in e.message else 0
                )
            for j, x in enumerate(
                db.scalars(
                    select(Execution)
                    .filter_by(investigation_id=r.id)
                    .order_by(Execution.created_at)
                )
            ):
                x.created_at = stamp + j / 4
