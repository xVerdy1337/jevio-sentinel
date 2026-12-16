import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

root = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(root.name) / "tests.db").as_posix()
os.environ["ADMIN_PASSWORD"] = "sentinel-test-only"
for key in ("REDIS_URL", "OTLP_URL", "OLLAMA_MODEL", "SECURE_COOKIE"):
    os.environ[key] = ""


@pytest.fixture
def client():
    from app.db import Base, engine
    from app.main import app

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app, base_url="http://localhost/api/v1/") as c:
        assert c.get("dashboard").status_code == 401
        assert c.post(
            "auth/login", json={"username": "admin", "password": os.environ["ADMIN_PASSWORD"]}
        ).is_success
        yield c
