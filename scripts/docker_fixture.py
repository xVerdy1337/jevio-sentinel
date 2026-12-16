"""Restricted, ephemeral test fixture for CI. Only observes its own job container."""

import json
import os
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path


def scenario(api, base, root):
    def docker(*args):
        return subprocess.check_output(["docker", *args], text=True, timeout=20).strip()

    # Resource-limited process grows a retained buffer to its application budget.
    code = """
import time, pathlib, sys
if not pathlib.Path('/tmp/attempt').exists():
    pathlib.Path('/tmp/attempt').touch()
    blocks=[]
    for _ in range(24):
        blocks.append(bytearray(1024*1024))
    print('ERROR out of memory at application budget',flush=True)
    sys.exit(1)
print('ERROR worker stopped',flush=True)
sys.exit(2)
"""
    cid = docker(
        "run",
        "-d",
        "--memory=128m",
        "--network=none",
        "--restart=on-failure:1",
        "jevio-sentinel:local",
        "python",
        "-c",
        code,
    )
    try:
        for _ in range(30):
            stats = docker(
                "inspect", "--format", "{{.State.Status}} {{.RestartCount}}", cid
            )
            if stats == "exited 1":
                break
            time.sleep(0.5)
        assert stats == "exited 1", stats
        log = docker("logs", cid)
        assert "ERROR worker stopped" in log

        class Fixture(BaseHTTPRequestHandler):
            def do_GET(self):
                responses = {
                    "/containers/json?all=1": json.dumps(
                        [
                            dict(
                                Id=cid,
                                Names=["/test-worker"],
                                State="exited",
                                Image="jevio-sentinel:local",
                            )
                        ]
                    ),
                    f"/containers/{cid}/json": json.dumps(
                        dict(RestartCount=int(stats.split()[1]), Config=dict(Tty=True))
                    ),
                    f"/containers/{cid}/logs?stdout=1&stderr=1&tail=6": log,
                }
                if self.path not in responses:
                    self.send_error(404)
                    return
                self.send_response(200)
                self.end_headers()
                self.wfile.write(responses[self.path].encode())

        with (
            HTTPServer(("127.0.0.1", 0), Fixture) as server,
            tempfile.TemporaryDirectory() as folder,
        ):
            threading.Thread(target=server.serve_forever, daemon=True).start()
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
                    DOCKER_READ_PROXY=f"http://127.0.0.1:{server.server_port}",
                    LOG_CONTAINERS="test-worker",
                ),
            )
            server.shutdown()
            identity = json.loads((Path(folder) / "identity.json").read_text())
            aid = identity["agent_id"]
            a = api("agents/" + aid)
            assert a["containers"][0][
                "restarts"
            ] == 1 and "ERROR worker stopped" in str(a["logs"])
            # Simulate host memory pressure without putting the runner under memory pressure.
            for ram in (42, 96):
                api(
                    "agents/" + aid + "/telemetry/batches",
                    dict(
                        observed_at=time.time(),
                        metrics=dict(cpu=14, ram=ram, disk=30, rx_bytes=0, tx_bytes=0),
                        logs=a["logs"],
                        containers=a["containers"],
                    ),
                    {"Authorization": "Bearer " + identity["credential"]},
                )
            for _ in range(30):
                data = api("dashboard")
                kinds = {
                    i["id"]: i["kind"]
                    for i in data["incidents"]
                    if i["agent_id"] == aid
                }
                reports = {
                    kinds[r["incident_id"]]: r
                    for r in data["investigations"]
                    if r["incident_id"] in kinds and r["report"]
                }
                if {"crash", "ram"} <= reports.keys():
                    break
                time.sleep(1)
            assert "exhaustion" in reports["ram"]["report"]["summary"]
            assert "worker stopped" in str(
                api("investigations/" + reports["crash"]["id"] + "/evidence")
            )
            print("Container crash and memory correlation passed")
    finally:
        docker("rm", "-f", cid)
