.PHONY: configure up down test web agent
configure:
	python scripts/configure.py
up: configure
	docker compose build api
	docker compose up -d --wait
down:
	docker compose down
test:
	cd apps/api && uv run ruff check app tests ../worker && uv run mypy app && uv run pytest -q
	cd agents/sentinel-agent && go vet ./... && go test ./...
	cd apps/web && pnpm lint && pnpm build && pnpm e2e
web:
	cd apps/web && pnpm install --frozen-lockfile && pnpm build
agent:
	cd agents/sentinel-agent && GOOS=linux go build -o sentinel-agent ./cmd/sentinel-agent
