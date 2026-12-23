"""Export only synthetic data into the standalone web build."""

import json
import os
import secrets
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient


def export():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        os.environ.update(
            DATABASE_URL="sqlite:///" + (Path(tmp) / "demo.db").as_posix(),
            ADMIN_PASSWORD=secrets.token_urlsafe(24),
            REDIS_URL="",
            OTLP_URL="",
            OLLAMA_MODEL="",
            SECURE_COOKIE="",
        )
        # Import only after isolating the database and external services.
        from app.db import Base, engine
        from app.main import app

        Base.metadata.create_all(engine)
        with TestClient(app, base_url="http://localhost/api/v1/") as client:
            client.post(
                "auth/login", json={"username": "admin", "password": os.environ["ADMIN_PASSWORD"]}
            ).raise_for_status()
            client.post("demo").raise_for_status()
            dashboard = client.get("dashboard").raise_for_status().json()
            if len(dashboard["agents"]) != 6 or not all(a["demo"] for a in dashboard["agents"]):
                raise ValueError("Expected the synthetic demo workspace")
            routes = {"dashboard": dashboard}
            for incident in dashboard["incidents"]:
                path = f"incidents/{incident['id']}/timeline"
                routes[path] = client.get(path).raise_for_status().json()
            for run in dashboard["investigations"]:
                for resource in ("evidence", "agents", "metrics"):
                    path = f"investigations/{run['id']}/{resource}"
                    routes[path] = client.get(path).raise_for_status().json()
        engine.dispose()
        output = Path(__file__).resolve().parents[1] / "web/demo-dist/demo.json"
        output.write_text(json.dumps(routes, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    export()
