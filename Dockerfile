FROM node:22-bookworm-slim AS ui
WORKDIR /ui
RUN npm install -g pnpm@10.28.2
COPY apps/web/package.json apps/web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps/web ./
RUN pnpm build

FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.7 /uv /bin/uv
WORKDIR /srv/api
COPY apps/api/pyproject.toml apps/api/uv.lock ./
RUN uv sync --frozen --no-dev && useradd --create-home sentinel
COPY apps/api ./
COPY apps/worker/sentinel_worker sentinel_worker
COPY --from=ui /ui/dist ../web/dist
ENV PATH="/srv/api/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
USER sentinel
CMD ["sh","-c","alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
