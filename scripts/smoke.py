"""Run against a disposable local Compose deployment only."""

import json
import os
import subprocess
import time
import tempfile
from urllib.request import build_opener, HTTPCookieProcessor, Request
from pathlib import Path

root = Path(__file__).resolve().parents[1]
env = dict(
    line.split("=", 1)
    for line in (root / ".env").read_text().splitlines()
    if "=" in line
)
base = "http://127.0.0.1:" + env.get("PORT", "8077")
client = build_opener(HTTPCookieProcessor())


def api(path, payload=None, headers=None):
    body = None if payload is None else json.dumps(payload).encode()
    req = Request(
        base + "/api/v1/" + path,
        body,
        {"Content-Type": "application/json", **(headers or {})},
    )
    with client.open(req, timeout=10) as res:
        return json.load(res)


api("auth/login", dict(username="admin", password=env["ADMIN_PASSWORD"]))
with tempfile.TemporaryDirectory() as folder:
    token = api("agents/enrollment-tokens", {})["enrollment_token"]
    subprocess.run(
        [str(root / ".local/sentinel-agent")],
        check=True,
        env=dict(
            os.environ,
            SENTINEL_URL=base,
            SENTINEL_STATE=folder,
            SENTINEL_ONCE="1",
            ENROLLMENT_TOKEN=token,
        ),
    )
    identity = json.loads((Path(folder) / "identity.json").read_text())
    path = "agents/" + identity["agent_id"]
    assert api(path)["history"]
    job = api(
        path + "/telemetry/batches",
        dict(
            observed_at=time.time() + 1,
            metrics=dict(cpu=99, ram=42, disk=30, rx_bytes=0, tx_bytes=0),
            logs=["sentinel-ci-sample"],
        ),
        {"Authorization": "Bearer " + identity["credential"]},
    )["investigations"]
    if not job:
        job = [r["id"] for r in api("dashboard")["investigations"]]
    for _ in range(30):
        if api("investigations/" + job[0])["status"] == "completed":
            break
        time.sleep(1)
    assert len(api("investigations/" + job[0] + "/agents")) == 6
print("Linux agent and investigation passed")

from docker_fixture import scenario

scenario(api, base, root)
