# Jevio Sentinel

**Your infrastructure. Understood.**

Jevio Sentinel is a self-hosted monitoring and incident investigation platform for Linux hosts and Docker workloads. This is a development preview of v0.1.0. [Русская инструкция](docs/quickstart.ru.md) · [Исходный план](docs/plan.ru.md) · [Security](SECURITY.md)

![Sentinel overview with six demo hosts and three active incidents](docs/images/overview.png)

## Features

- Enroll an outbound-only Go agent with a single-use token. Track CPU, RAM, root filesystem usage and network counters. Optionally observe containers and selected log tails.
- Detect CPU or RAM usage at 90%, disk usage at 95%, container exits and restarts. Deduplicate active alerts per host and subject.
- Create an incident manually, acknowledge it, start a new investigation, inspect past runs and resolve it. Approval records an operator decision. No commands are executed.
- Review timestamped evidence, structured agent results, estimated confidence, risk, rollback guidance and runbooks.

## Architecture

```mermaid
flowchart LR
  Linux --> Go[Sentinel Agent]
  Proxy[Filtered Docker API] --> Go
  Go -->|HTTPS| API[FastAPI]
  Web[React] <--> API
  API --> PG[(PostgreSQL)]
  API --> Redis[Redis Streams]
  Redis --> Worker[Python worker]
  Worker <--> PG
  Worker --> Ollama[Optional local Ollama]
  API --> OT[OpenTelemetry Collector]
  OT --> Loki
  Prometheus -->|scrape| OT
```

See [architecture decisions](docs/adr/0001-foundation.md), [OpenAPI](contracts/openapi/sentinel.json) and the [telemetry schema](contracts/json-schema/batch.json).

## Demo

The dashboard defaults to Russian. Select **English** on the sign-in page or in the header to follow the English steps below. Your browser remembers the selection. Raw logs, custom content and free-form model output retain their original language.

Choose **Load demo** in an empty workspace. Six simulated hosts and three incidents are added to the current database. The demo uses fixed input patterns and the same ingestion rules as connected hosts. The samples are historical and do not update. Use a separate database for production data.

Open **High memory usage**, compare the first and last samples, expand **Agent activity**, and inspect the Docker and log evidence. Click **Run investigation** to repeat analysis with your configured provider. Compare runs using the history selector. Approve the plan only after reviewing it.

![Incident evidence, agent activity and approval](docs/images/report.png)

## Quick start

Install Docker with Compose and Python 3.12+ for the configuration helper. Run from the repository root.

```sh
python scripts/configure.py
docker compose build api
docker compose up -d --wait
```

Open <http://127.0.0.1:8077>. The first startup creates the administrator **admin** using `ADMIN_PASSWORD` from the generated local `.env`. The file is excluded from Git. Keep it private. Editing this variable later does not reset an existing account. Stop the deployment with `docker compose down`. Persistent volumes retain state.

### Local development without Docker

Use Node 22, pnpm, Python 3.13 and uv. The API serves the built dashboard. This mode uses SQLite and an in-process task runner. Prometheus, Loki and Redis are optional in local development.

```sh
python scripts/configure.py
cd apps/web
pnpm install --frozen-lockfile
pnpm build
cd ../api
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn app.main:app --host 127.0.0.1 --port 8077
```

Use one Uvicorn process in SQLite mode. Run `pnpm dev` from `apps/web` for hot reload. The frontend proxies API calls to port 8077.

## Installation

Build the Linux agent on Linux with Go 1.23+.

```sh
cd agents/sentinel-agent
go build -o sentinel-agent ./cmd/sentinel-agent
```

Configure an HTTPS reverse proxy in front of Sentinel for remote agents. On the same host, loopback HTTP works. In **Add host**, generate a token, then run these commands in Bash on the monitored host as a dedicated unprivileged user.

```bash
export SENTINEL_URL=https://sentinel.example.org
read -rs -p 'Enrollment token: ' ENROLLMENT_TOKEN
export ENROLLMENT_TOKEN
./sentinel-agent
```

After registration, unset the token in the parent shell. The agent saves its identity in `~/.local/state/jevio-sentinel/identity.json` with mode 0600. Restart without the token. For systemd see [the sample unit](deploy/systemd/jevio-sentinel.service). Keep the same state directory during installation and setup. To rotate a credential, stop the agent, rotate it from the host page, replace only the credential field in the identity file, preserve permissions and restart.

## Configuration

| Setting | Behavior |
| --- | --- |
| `PORT` | Compose HTTP port on loopback, default 8077 |
| `SECURE_COOKIE=1` | Set when the UI is served over HTTPS |
| `DATABASE_URL` | Local SQLAlchemy URL, defaults to `sqlite:///sentinel.db` |
| `REDIS_URL`, `OTLP_URL` | Enable worker dispatch and telemetry export, configured by Compose |
| `OLLAMA_MODEL` | Optional installed Ollama model supporting structured output, e.g. `lfm3:latest` |
| `OLLAMA_URL` | Trusted inference endpoint. Defaults to local port 11434 in native mode and the Docker host address in Compose |
| `SENTINEL_STATE` | Private writable directory for the Linux agent |
| `DOCKER_READ_PROXY` | Optional loopback endpoint such as `http://127.0.0.1:23751`. See [proxy contract](SECURITY.md) |
| `LOG_CONTAINERS` | Comma-separated exact container names. Log collection defaults to off |

## AI agents

Triage → Metrics → Logs → Change → RCA → Remediation. Each stage produces a validated finding and retains its provider, duration, evidence IDs and available token counts. The worker uses up to one model request per stage. Malformed findings, unknown or missing evidence IDs and unavailable models trigger a visible rules fallback. RCA selects among an evidence-based hypothesis, an alternative and an inconclusive result. Confidence is heuristic. A log message and cumulative restarts alone cannot prove a memory leak.

The default mode is deterministic. To enable inference, set `OLLAMA_MODEL` in the root `.env`, ensure the worker can reach your trusted Ollama endpoint and restart the services. In Compose, recreate the API and worker after configuration changes. Initial demo runs always use rules. Run a new investigation to use the model.

## Security

Read [SECURITY.md](SECURITY.md) before connecting any host. This preview targets one trusted administrator. Keep the API, model, databases and telemetry stores on private networks. No SSH, remote shell or autonomous remediation is included.

## Roadmap

Release work includes load and retention tests, independent security review, calibrated incident benchmarks, additional live failure tests and production hardening. Notifications, multi-user roles and Kubernetes are deferred. The [original proposal](docs/plan.ru.md) describes planned work as well as implemented features.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and test commands and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations. Licensed under [Apache 2.0](LICENSE).
