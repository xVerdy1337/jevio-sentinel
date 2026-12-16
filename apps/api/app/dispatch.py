import logging
import os
import time

import httpx
from redis import Redis, RedisError

from .workflow import safe_process

STREAM = "investigations"


def dispatch(ids):
    for rid in ids:
        if os.getenv("REDIS_URL"):
            try:
                Redis.from_url(
                    os.environ["REDIS_URL"], socket_connect_timeout=2, socket_timeout=2
                ).xadd(STREAM, {"id": rid}, maxlen=10000)
            except RedisError:
                logging.warning("Queue unavailable. Worker will recover from database.")
        else:
            safe_process(rid)


def export(workspace, aid, at, metrics, logs):
    base = os.getenv("OTLP_URL")
    if not base:
        return
    attrs = [
        dict(key=k, value=dict(stringValue=v))
        for k, v in (
            ("service.name", "sentinel-agent"),
            ("host.id", aid),
            ("workspace.id", workspace),
        )
    ]
    resource = dict(attributes=attrs)
    ts = str(int(at * 1e9))
    gauges = [
        dict(
            name="sentinel_" + k,
            gauge=dict(dataPoints=[dict(timeUnixNano=ts, asDouble=float(v), attributes=attrs[1:])]),
        )
        for k, v in metrics.items()
    ]
    records = [
        dict(timeUnixNano=ts, observedTimeUnixNano=str(time.time_ns()), body=dict(stringValue=line))
        for line in logs
    ]
    try:
        with httpx.Client(timeout=3, trust_env=False) as client:
            client.post(
                base + "/v1/metrics",
                json=dict(
                    resourceMetrics=[dict(resource=resource, scopeMetrics=[dict(metrics=gauges)])]
                ),
            ).raise_for_status()
            if records:
                client.post(
                    base + "/v1/logs",
                    json=dict(
                        resourceLogs=[dict(resource=resource, scopeLogs=[dict(logRecords=records)])]
                    ),
                ).raise_for_status()
    except httpx.HTTPError:
        logging.warning("Telemetry export unavailable for %s", aid)
