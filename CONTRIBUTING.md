# Contributing

Start with a focused change and a reproducible scenario. Keep the Go agent outbound-only. Preserve workspace filters, the separation between detection and inference, and the boundary between review and command execution.

## Local checks

From apps/api with Python 3.13 and uv, run the following.

```sh
uv sync --frozen
uv run ruff check app tests ../worker
uv run mypy app
uv run alembic upgrade head
uv run alembic check
uv run pytest -q
uv run python contracts.py
```

Tests use a temporary SQLite database. Generate a versioned Alembic migration for schema changes. Inspect the migration and test a clean upgrade.

From apps/web with Node 22 and pnpm, regenerate the client definitions after API changes. Keep the schema exports, generated TypeScript and lockfiles in the same change.

```sh
pnpm install --frozen-lockfile
pnpm types
pnpm lint
pnpm build
pnpm exec playwright install chromium
pnpm e2e
```

From agents/sentinel-agent, run `go fmt ./...`, `go vet ./...` and `go test ./...`. Use the race detector on a supported host. The Actions workflow also runs the Linux binary against a disposable Compose deployment. Smoke tests enroll disposable agents and generate incidents. Never run them against a shared environment.

Include a description of the observed behavior, the test results and any limitations in your pull request. Do not commit local environment files or production telemetry.
