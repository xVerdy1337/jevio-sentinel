"""Redis Streams wakes the worker. SQL remains the durable source of pending jobs."""

import logging
import os
import time

from redis import Redis, RedisError
from sqlalchemy import select

from app.db import Investigation, Session
from app.dispatch import STREAM
from app.workflow import safe_process


def recover():
    with Session() as db:
        jobs = list(
            db.scalars(
                select(Investigation.id)
                .where(
                    (Investigation.status == "queued")
                    | (
                        (Investigation.status == "running")
                        & (Investigation.updated_at < time.time() - 180)
                    )
                )
                .order_by(Investigation.created_at)
                .limit(20)
            )
        )
    for rid in jobs:
        safe_process(rid)


def main():
    client = Redis.from_url(os.environ["REDIS_URL"], decode_responses=True, socket_timeout=10)
    cursor = "0-0"
    while True:
        recover()
        try:
            for _, events in client.xread({STREAM: cursor}, block=5000, count=32):
                for cursor, data in events:
                    safe_process(data["id"])
                    client.xdel(STREAM, cursor)
        except RedisError:
            logging.warning("Redis unavailable, retrying in 5 seconds")
            time.sleep(5)


if __name__ == "__main__":
    main()
