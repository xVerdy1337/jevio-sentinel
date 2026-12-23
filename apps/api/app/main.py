import asyncio
import json
import os
import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import delete, select, text

from . import auth, bootstrap, dispatch
from . import schemas as s
from .auth import DB, Admin, audit, digest
from .db import (
    Agent,
    Audit,
    Event,
    Execution,
    Incident,
    Investigation,
    Runbook,
    Session,
    Token,
    User,
    Workspace,
    uid,
)
from .detection import create, ingest, note, queue
from .workflow import evidence


@asynccontextmanager
async def lifespan(app):
    bootstrap.init()
    if not os.getenv("REDIS_URL"):
        with Session() as db:
            pending = list(
                db.scalars(
                    select(Investigation.id).where(Investigation.status.in_(["queued", "running"]))
                )
            )
            for rid in pending:
                job = db.get(Investigation, rid)
                if job:
                    job.status = "queued"
            db.commit()
        task = asyncio.create_task(asyncio.to_thread(dispatch.dispatch, pending))
        yield
        await task
    else:
        yield


app = FastAPI(title="Jevio Sentinel", version="0.1.0-dev", lifespan=lifespan)
api = APIRouter(prefix="/api/v1")
api.include_router(auth.router)


@app.middleware("http")
async def headers(request: Request, call_next):
    if request.method not in {"HEAD", "GET", "OPTIONS"}:
        if request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail": "Use the same origin."}, 403)
        if int(request.headers.get("content-length", "0")) > 524288:
            return JSONResponse({"detail": "Payload too large."}, 413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Check the request fields and try again."}, 422)


@app.get("/health")
def health(db: DB):
    db.execute(text("select 1"))
    return {"status": "ok"}


def rows(db, u, model, **kwargs):
    return list(
        db.scalars(
            select(model)
            .filter_by(workspace_id=u.workspace_id, **kwargs)
            .order_by(model.created_at.desc())
        )
    )


def get(db, u, model, key):
    row = db.scalar(select(model).filter_by(workspace_id=u.workspace_id, id=key))
    if not row or (model is Agent and row.removed):
        raise HTTPException(404, "Record not found. Refresh the page.")
    return row


def view(r):
    return s.InvestigationView.model_validate(
        {**{k: getattr(r, k) for k in s.InvestigationView.model_fields}, "report": r.report or None}
    )


@api.get("/dashboard", response_model=s.Dashboard)
def dashboard(db: DB, u: Admin):
    assignments = db.execute(
        select(Audit.target, User.username)
        .join(User, User.id == Audit.actor)
        .where(
            Audit.workspace_id == u.workspace_id,
            User.workspace_id == u.workspace_id,
            Audit.action == "acknowledged",
        )
    )
    return dict(
        assignees={target: username for target, username in assignments},
        workspace=get_workspace(db, u),
        username=u.username,
        model=os.getenv("OLLAMA_MODEL") or "Rules",
        agents=rows(db, u, Agent, removed=False),
        incidents=rows(db, u, Incident),
        investigations=[view(r) for r in rows(db, u, Investigation)],
        runbooks=rows(db, u, Runbook),
    )


def get_workspace(db, u):
    return db.get(Workspace, u.workspace_id).name


@api.post("/demo")
def demo(db: DB, u: Admin):
    db.commit()
    bootstrap.seed(u.workspace_id)
    return {"ok": True}


@api.post("/agents/enrollment-tokens")
def mint(db: DB, u: Admin):
    key = secrets.token_urlsafe(32)
    expires = time.time() + 600
    db.execute(delete(Token).where(Token.expires < time.time()))
    db.add(Token(id=digest(key), workspace_id=u.workspace_id, expires=expires))
    audit(db, u, "enrollment issued", digest(key))
    db.commit()
    return dict(enrollment_token=key, expires_at=expires)


@api.post("/agents/enroll")
def enroll(db: DB, data: s.Enrollment):
    ws = db.scalar(
        delete(Token)
        .where(Token.id == digest(data.enrollment_token), Token.expires > time.time())
        .returning(Token.workspace_id)
    )
    if not ws:
        raise HTTPException(401, "Generate a new enrollment token.")
    secret = secrets.token_urlsafe(32)
    a = Agent(
        id=uid(),
        workspace_id=ws,
        credential_hash=digest(secret),
        **data.model_dump(exclude={"enrollment_token"}),
    )
    db.add(a)
    audit(db, a, "enrolled", a.id)
    db.commit()
    return dict(
        agent_id=a.id, credential=secret, config=dict(heartbeat_interval=30, batch_interval=10)
    )


def sender(db, key, request):
    authz = request.headers.get("authorization", "")
    a = db.scalar(select(Agent).filter_by(id=key, removed=False, demo=False).with_for_update())
    if (
        not a
        or not authz.startswith("Bearer ")
        or not secrets.compare_digest(a.credential_hash or "", digest(authz[7:]))
    ):
        raise HTTPException(401, "Agent credential rejected.")
    return a


@api.get("/agents", response_model=list[s.HostView])
def agents(db: DB, u: Admin):
    return rows(db, u, Agent, removed=False)


@api.get("/agents/{key}", response_model=s.HostView)
def host(db: DB, u: Admin, key: str):
    return get(db, u, Agent, key)


@api.post("/agents/{key}/heartbeat")
def beat(db: DB, key: str, request: Request):
    a = sender(db, key, request)
    a.last_heartbeat_at = time.time()
    db.commit()
    return {"ok": True}


@api.post("/agents/{key}/telemetry/batches")
def telemetry(db: DB, key: str, b: s.Batch, request: Request, bg: BackgroundTasks):
    a = sender(db, key, request)
    if b.observed_at > time.time() + 60:
        raise HTTPException(422, "Check the agent clock.")
    if a.history and b.observed_at <= a.history[-1]["at"]:
        return {"accepted": False, "investigations": []}
    ids = ingest(db, a, b)
    db.commit()
    bg.add_task(dispatch.export, a.workspace_id, key, b.observed_at, b.metrics.model_dump(), a.logs)
    bg.add_task(dispatch.dispatch, ids)
    return {"accepted": True, "investigations": ids}


@api.post("/agents/{key}/rotate-token")
def rotate(db: DB, u: Admin, key: str):
    a = get(db, u, Agent, key)
    if a.demo:
        raise HTTPException(409, "Use a connected host.")
    secret = secrets.token_urlsafe(32)
    a.credential_hash = digest(secret)
    audit(db, u, "rotate", key)
    db.commit()
    return {"credential": secret}


@api.delete("/agents/{key}")
def revoke(db: DB, u: Admin, key: str):
    a = get(db, u, Agent, key)
    a.credential_hash = None
    a.removed = True
    audit(db, u, "revoke", key)
    db.commit()
    return {"ok": True}


@api.get("/incidents", response_model=list[s.IncidentView])
def incidents(db: DB, u: Admin):
    return rows(db, u, Incident)


@api.post("/incidents", response_model=s.IncidentView)
def manual(db: DB, u: Admin, data: s.Manual, bg: BackgroundTasks):
    a = get(db, u, Agent, data.agent_id)
    run = create(db, a, "manual", data.title, data.severity, uid())
    assert run
    db.commit()
    bg.add_task(dispatch.dispatch, [run.id])
    return get(db, u, Incident, run.incident_id)


@api.get("/incidents/{key}", response_model=s.IncidentView)
def incident(db: DB, u: Admin, key: str):
    return get(db, u, Incident, key)


@api.get("/incidents/{key}/timeline", response_model=list[s.EventView])
def timeline(db: DB, u: Admin, key: str):
    get(db, u, Incident, key)
    return rows(db, u, Event, incident_id=key)[::-1]


def transition(db, u, key, status):
    i = get(db, u, Incident, key)
    allowed = {
        "acknowledged": ("open",),
        "confirmed": ("acknowledged",),
        "resolved": ("open", "acknowledged", "confirmed"),
    }
    if i.status not in allowed[status]:
        raise HTTPException(409, "Incident already updated. Refresh the page.")
    i.status = status
    if status == "resolved":
        i.resolved_at = time.time()
    note(db, i, f"{status.capitalize()} by {u.username}")
    audit(db, u, status, i.id)
    db.commit()
    return i


@api.post("/incidents/{key}/acknowledge", response_model=s.IncidentView)
def ack(db: DB, u: Admin, key: str):
    return transition(db, u, key, "acknowledged")


@api.post("/incidents/{key}/confirm", response_model=s.IncidentView)
def confirm_incident(db: DB, u: Admin, key: str):
    return transition(db, u, key, "confirmed")


@api.post("/incidents/{key}/resolve", response_model=s.IncidentView)
def resolve(db: DB, u: Admin, key: str):
    return transition(db, u, key, "resolved")


@api.post("/incidents/{key}/investigations", response_model=s.InvestigationView)
def investigate(db: DB, u: Admin, key: str, bg: BackgroundTasks):
    i = get(db, u, Incident, key)
    if any(r.status in ("queued", "running") for r in rows(db, u, Investigation, incident_id=key)):
        raise HTTPException(409, "Wait for the current investigation to finish.")
    r = queue(db, i, get(db, u, Agent, i.agent_id))
    db.commit()
    bg.add_task(dispatch.dispatch, [r.id])
    return view(r)


@api.get("/investigations/{key}", response_model=s.InvestigationView)
def investigation(db: DB, u: Admin, key: str):
    return view(get(db, u, Investigation, key))


@api.get("/investigations/{key}/agents", response_model=list[s.StepView])
def executions(db: DB, u: Admin, key: str):
    get(db, u, Investigation, key)
    return rows(db, u, Execution, investigation_id=key)[::-1]


@api.get("/investigations/{key}/evidence", response_model=list[s.Evidence])
def facts(db: DB, u: Admin, key: str):
    r = get(db, u, Investigation, key)
    return evidence(r.snapshot, r.created_at)


@api.get("/investigations/{key}/metrics", response_model=list[s.Point])
def saved_metrics(db: DB, u: Admin, key: str):
    return get(db, u, Investigation, key).snapshot["history"]


@api.get("/investigations/{key}/report", response_model=s.Report)
def report(db: DB, u: Admin, key: str):
    r = get(db, u, Investigation, key)
    if not r.report:
        raise HTTPException(409, "Wait for the investigation to finish.")
    return r.report


@api.get("/investigations/{key}/stream")
def stream(db: DB, u: Admin, key: str):
    get(db, u, Investigation, key)
    db.commit()

    async def events():
        for _ in range(300):
            with Session() as session:
                r = get(session, u, Investigation, key)
                payload = json.dumps({"stage": r.current_stage, "status": r.status})
            yield f"data: {payload}\n\n"
            if r.status in ("completed", "failed"):
                return
            await asyncio.sleep(1)

    return StreamingResponse(events(), media_type="text/event-stream")


@api.get("/runbooks", response_model=list[s.RunbookView])
def books(db: DB, u: Admin):
    return rows(db, u, Runbook)


@api.get("/runbooks/{key}", response_model=s.RunbookView)
def book(db: DB, u: Admin, key: str):
    return get(db, u, Runbook, key)


@api.post("/runbooks", response_model=s.RunbookView)
def add_book(db: DB, u: Admin, data: s.Book):
    b = Runbook(workspace_id=u.workspace_id, **data.model_dump())
    db.add(b)
    db.flush()
    audit(db, u, "runbook created", b.id)
    db.commit()
    return b


@api.put("/runbooks/{key}", response_model=s.RunbookView)
def update_book(db: DB, u: Admin, key: str, data: s.Book):
    book = get(db, u, Runbook, key)
    book.title = data.title
    book.steps = data.steps
    audit(db, u, "runbook updated", key)
    db.commit()
    return book


@api.delete("/runbooks/{key}")
def delete_book(db: DB, u: Admin, key: str):
    book = get(db, u, Runbook, key)
    db.delete(book)
    audit(db, u, "runbook deleted", key)
    db.commit()
    return {"id": key}


@api.put("/recommendations/{key}/steps/{index}", response_model=s.Report)
def record_step(db: DB, u: Admin, key: str, index: int, data: s.StepUpdate):
    run = get(db, u, Investigation, key)
    incident = get(db, u, Incident, run.incident_id)
    if incident.status == "resolved" or not run.report:
        raise HTTPException(409, "Incident already updated. Refresh the page.")
    if not 0 <= index < len(run.report["steps"]):
        raise HTTPException(404, "Record not found. Refresh the page.")
    done = set(run.report.get("completed_steps", []))
    if (index in done) != data.done:
        if data.done:
            done.add(index)
        else:
            done.remove(index)
        run.report = {**run.report, "completed_steps": sorted(done)}
        verb = "Completed" if data.done else "Reopened"
        note(db, incident, f"{verb} step {index + 1} of {key} by {u.username}")
        audit(db, u, f"{verb} step {index + 1}", key)
        db.commit()
    return run.report


@api.post("/recommendations/{key}/approve")
def approve(db: DB, u: Admin, key: str):
    r = get(db, u, Investigation, key)
    if not r.report:
        raise HTTPException(409, "Wait for the report.")
    if not r.approved_at:
        r.approved_at = time.time()
        note(db, get(db, u, Incident, r.incident_id), "Plan approved by " + u.username)
        audit(db, u, "plan approved", key)
        db.commit()
    return {"approved_at": r.approved_at}


app.include_router(api)
web = Path(os.getenv("WEB_DIST", "../web/dist"))
if web.is_dir():
    app.mount("/", StaticFiles(directory=web, html=True))
