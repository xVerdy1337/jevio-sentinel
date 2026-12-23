import json
import time
from pathlib import Path

import jsonschema
import pytest
from sqlalchemy import select

from app.db import Agent, Session, Token, Workspace
from app.workflow import STAGES, process


def enroll(c):
    data = dict(
        hostname="test",
        platform="linux",
        architecture="amd64",
        agent_version="0.1",
        enrollment_token=c.post("agents/enrollment-tokens").json()["enrollment_token"],
    )
    res = c.post("agents/enroll", json=data).json()
    assert c.post("agents/enroll", json=data).status_code == 401
    return "agents/" + res["agent_id"], {"Authorization": "Bearer " + res["credential"]}


def sample(ts, cpu=20, ram=20, state="running", restarts=0):
    return dict(
        observed_at=ts,
        metrics=dict(cpu=cpu, ram=ram, disk=50, rx_bytes=1, tx_bytes=2),
        containers=[dict(name="api", state=state, image="api:1", restarts=restarts)],
        logs=["password=discard", "ERROR out of memory" if restarts else "worker exited"],
    )


@pytest.mark.parametrize(
    ("kind", "args"),
    [("cpu", dict(cpu=98)), ("crash", dict(state="exited")), ("ram", dict(ram=95, restarts=3))],
)
def test_scenarios(client, kind, args):
    c = client
    path, headers = enroll(c)
    url = path + "/telemetry/batches"
    t = time.time() - 5
    assert c.post(url, headers=headers, json=sample(t)).json()["investigations"] == []
    b = sample(t + 1, **args)
    jsonschema.validate(b, json.loads(Path("../../contracts/json-schema/batch.json").read_text()))
    (rid,) = c.post(url, headers=headers, json=b).json()["investigations"]
    assert not c.post(url, headers=headers, json=b).json()["accepted"]
    assert not c.post(url, headers=headers, json=sample(t + 2, **args)).json()["investigations"]
    d = c.get("dashboard")
    assert "discard" not in d.text and "credential" not in d.text
    assert len(d.json()["agents"][0]["history"]) == 3
    (i,) = d.json()["incidents"]
    assert i["kind"] == kind
    run = "investigations/" + rid
    process(rid)
    steps = c.get(run + "/agents").json()
    assert [x["agent_type"] for x in steps] == STAGES
    ids = {e["id"] for e in c.get(run + "/evidence").json()}
    assert all(set(x["output"]["evidence_ids"]) <= ids for x in steps)
    assert "completed" in c.get(run + "/stream").text
    report = c.get(run + "/report").json()
    assert len(c.get(run + "/metrics").json()) == 2
    step = "recommendations/" + rid + "/steps/"
    assert c.put(step + "99", json={"done": True}).status_code == 404
    for _ in range(2):
        assert c.put(step + "0", json={"done": True}).json()["completed_steps"] == [0]
    assert c.get(run + "/report").json()["completed_steps"] == [0]
    assert c.put(step + "0", json={"done": False}).json()["completed_steps"] == []
    if kind == "ram":
        assert "exhaustion" in report["summary"]
    if kind == "crash":
        assert "worker exited" in c.get(run + "/evidence").text
    path = "incidents/" + i["id"]
    assert c.post(path + "/confirm").status_code == 409
    assert i["id"] not in c.get("dashboard").json()["assignees"]
    assert c.post(path + "/acknowledge").is_success
    assert c.get("dashboard").json()["assignees"][i["id"]] == "admin"
    assert c.post(path + "/confirm").json()["status"] == "confirmed"
    assert c.post(path + "/confirm").status_code == 409
    assert c.post(path + "/acknowledge").status_code == 409
    assert c.post(path + "/investigations").json()["status"] == "queued"
    assert c.post("recommendations/" + rid + "/approve").json()["approved_at"]
    assert c.post(path + "/resolve").json()["status"] == "resolved"
    assert c.post(path + "/acknowledge").status_code == 409
    assert c.put(step + "0", json={"done": True}).status_code == 409
    history = c.get(path + "/timeline").text
    assert "approved" in history
    assert history.count("Completed step 1 of " + rid) == 1
    assert "Reopened step 1 of " + rid in history


def test_access(client):
    path, headers = enroll(client)
    assert client.post(path + "/heartbeat", headers=headers).is_success
    new = client.post(path + "/rotate-token").json()["credential"]
    assert client.post(path + "/heartbeat", headers=headers).status_code == 401
    assert client.delete(path).is_success
    assert (
        client.post(path + "/heartbeat", headers={"Authorization": "Bearer " + new}).status_code
        == 401
    )
    assert client.post("auth/refresh").is_success
    assert client.post("auth/logout").is_success
    assert client.get("incidents").status_code == 401


def test_isolation_and_expiry(client):
    path, headers = enroll(client)
    key = client.post("agents/enrollment-tokens").json()["enrollment_token"]
    with Session.begin() as db:
        db.add(Workspace(id="second", name="Second"))
        db.flush()
        db.scalars(select(Agent)).one().workspace_id = "second"
        db.scalars(select(Token)).one().expires = 0
    assert client.get(path).status_code == 404
    assert client.post(path + "/rotate-token").status_code == 404
    assert (
        client.post(
            "agents/enroll",
            json=dict(
                hostname="test",
                platform="linux",
                architecture="x",
                agent_version="1",
                enrollment_token=key,
            ),
        ).status_code
        == 401
    )


def test_demo(client):
    for _ in range(2):
        assert client.post("demo").is_success
    d = client.get("dashboard").json()
    assert len(d["agents"]) == 6
    assert sorted(i["kind"] for i in d["incidents"]) == ["cpu", "crash", "ram"]
    assert len(d["investigations"]) == 3


def test_model_validation(monkeypatch):
    import httpx

    from app.schemas import Finding
    from app.workflow import infer

    monkeypatch.setenv("OLLAMA_MODEL", "test")
    baseline = Finding(
        description="CPU elevated", confidence=0.5, evidence_ids=["ev_1"], limitations=[]
    )

    def post(*args, **kw):
        assert "untrusted text" not in str(kw)
        return httpx.Response(
            200,
            request=httpx.Request("POST", "http://localhost"),
            json={
                "message": {
                    "content": baseline.model_copy(
                        update={"evidence_ids": ["fake"]}
                    ).model_dump_json()
                }
            },
        )

    monkeypatch.setattr(httpx, "post", post)
    assert (
        infer(
            "Logs", baseline, [dict(id="ev_1", source_type="log", description="untrusted text")], []
        )[1]
        == "rules (fallback)"
    )


@pytest.mark.parametrize(
    ("stage", "claim"),
    [
        ("RCA", "Memory spike then drop."),
        ("Metrics", "RAM fell despite a higher latest reading."),
        ("RCA", "The database was down."),
    ],
)
def test_unsupported_model_claims(monkeypatch, stage, claim):
    import httpx

    from app.schemas import Finding
    from app.workflow import infer

    monkeypatch.setenv("OLLAMA_MODEL", "test")
    baseline = Finding(
        description="Memory usage rose.",
        confidence=0.6,
        evidence_ids=["ev_2", "ev_3"],
        limitations=[],
    )
    facts = [
        dict(id="ev_2", source_type="metrics", description="RAM 45.0%"),
        dict(id="ev_3", source_type="metrics", description="RAM 96.0%"),
    ]

    def post(*args, **kw):
        if stage == "RCA":
            assert claim not in kw["json"]["format"]["properties"]["description"]["enum"]
        return httpx.Response(
            200,
            request=httpx.Request("POST", "http://localhost"),
            json={
                "message": {
                    "content": baseline.model_copy(update={"description": claim}).model_dump_json()
                }
            },
        )

    monkeypatch.setattr(httpx, "post", post)
    result, provider, _ = infer(stage, baseline, facts, [])
    assert provider == "rules (fallback)"
    assert result.description == "Memory usage rose."


def test_runbooks(client):
    data = {"title": "Check disk", "steps": ["Check free space"]}
    book = client.post("runbooks", json=data).json()
    path = "runbooks/" + book["id"]
    assert client.put(path, json=dict(data, steps=[" "])).status_code == 422
    assert client.get(path).json() == book
    updated = {"title": "Disk", "steps": ["Inspect logs", "Check space"]}
    assert client.put(path, json=updated).status_code == 200
    assert client.get(path).json() == {**book, **updated}
    assert client.delete(path).status_code == 200
    assert client.get(path).status_code == 404
    assert client.put(path, json=data).status_code == 404
