import hashlib
import os
import secrets
import time
from typing import Annotated

from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session as DBSession

from .bootstrap import hasher
from .db import Audit, Login, Session, User
from .schemas import Credentials

router = APIRouter()


def connect():
    with Session() as db:
        yield db


DB = Annotated[DBSession, Depends(connect)]


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def audit(db, u, action, target):
    db.add(Audit(workspace_id=u.workspace_id, actor=u.id, action=action, target=target))


def current(request: Request, db: DB):
    session = db.get(Login, digest(request.cookies.get("sentinel", "")))
    if not session or session.expires <= time.time():
        raise HTTPException(401, "Sign in to continue.")
    u = db.get(User, session.user_id)
    if not u or u.workspace_id != session.workspace_id or u.role != "admin":
        raise HTTPException(403, "Administrator access required.")
    return u


Admin = Annotated[User, Depends(current)]


def issue(db, u, response):
    secret = secrets.token_urlsafe(32)
    db.execute(delete(Login).where(Login.expires < time.time()))
    db.add(
        Login(
            id=digest(secret),
            workspace_id=u.workspace_id,
            user_id=u.id,
            expires=time.time() + 28800,
        )
    )
    audit(db, u, "session issued", u.id)
    db.commit()
    response.set_cookie(
        "sentinel",
        secret,
        max_age=28800,
        httponly=True,
        samesite="strict",
        secure=os.getenv("SECURE_COOKIE") == "1",
        path="/api",
    )
    return {"username": u.username}


@router.post("/auth/login")
def login(data: Credentials, db: DB, response: Response):
    u = db.scalar(select(User).filter_by(username=data.username))
    try:
        if u and hasher.verify(u.password_hash, data.password):
            return issue(db, u, response)
    except VerifyMismatchError:
        pass
    raise HTTPException(401, "Check your username and password and try again.")


@router.post("/auth/logout")
def logout(request: Request, response: Response, db: DB, u: Admin):
    db.execute(delete(Login).where(Login.id == digest(request.cookies["sentinel"])))
    audit(db, u, "logout", u.id)
    db.commit()
    response.delete_cookie("sentinel", path="/api")
    return {"ok": True}


@router.post("/auth/refresh")
def refresh(request: Request, response: Response, db: DB, u: Admin):
    if not db.scalar(
        delete(Login).where(Login.id == digest(request.cookies["sentinel"])).returning(Login.id)
    ):
        raise HTTPException(401, "Sign in again.")
    return issue(db, u, response)


@router.get("/auth/me")
def me(u: Admin):
    return {"username": u.username, "workspace_id": u.workspace_id, "role": u.role}
