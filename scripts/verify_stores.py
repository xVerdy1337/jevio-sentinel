"""Executed inside the API container on a disposable Compose network."""

import time
from urllib.parse import urlencode
import httpx


def query(host, expr):
    response = httpx.get(host + "?" + urlencode({"query": expr}), timeout=5)
    response.raise_for_status()
    return response.json()["data"]["result"]


metrics = logs = False
for _ in range(30):
    try:
        metrics = bool(query("http://prometheus:9090/api/v1/query", "sentinel_cpu"))
        logs = bool(
            query(
                "http://loki:3100/loki/api/v1/query_range",
                '{service_name="sentinel-agent"} |= "sentinel-ci-sample"',
            )
        )
        if metrics and logs:
            break
    except httpx.HTTPError as exc:
        print(type(exc).__name__)
    time.sleep(2)
print("Prometheus metric", metrics, "Loki record", logs)
assert metrics and logs
