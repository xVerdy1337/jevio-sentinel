# Security

Use an isolated development environment and synthetic telemetry for evaluation. Report suspected security issues privately to the repository owner. Exclude credentials and infrastructure identifiers from reports, logs, issues and screenshots.

## Deployment boundaries

- Expose only the HTTPS reverse proxy to authorized operators and agents. Enforce request size limits, login rate limits, timeouts and authentication network policies at the proxy. Use a valid certificate and enable SECURE_COOKIE for HTTPS. Compose binds the UI to loopback only.
- The initial account is a workspace administrator. No signup or multi-user provisioning exists. Authentication uses Argon2 and expiring, HttpOnly, SameSite Strict cookies. Enrollment tokens expire after ten minutes. Sessions and agent credentials are stored as digests. Revoke lost credentials promptly.
- Protect the agent state directory, database backups and .env. The spool is plaintext, bounded by sample count and intended for a dedicated local user. Avoid shared filesystems. The generated administrator password is used only to bootstrap a new database.
- Log redaction discards lines matching common credential indicators. It cannot reliably identify all secrets or personal data. Enable only sanitized sources, restrict retention and use a trusted local model. The inference adapter sends summaries, hostname and numeric measurements. Raw Docker log lines are excluded. Treat telemetry and model output as untrusted.
- Monitor Prometheus and Loki storage and configure retention for your environment. The public dashboard API is protected by a session. The Compose telemetry services rely on network isolation and must not be published.

## Optional Docker read proxy

The Go agent never needs direct access to the Docker socket. Supply a separate loopback proxy that denies every other route and HTTP method, validates container IDs and filters the returned JSON. The proxy is operator-provided. Do not bind the Docker daemon's unauthenticated TCP interface.

| Allowed GET | Required result |
| --- | --- |
| /containers/json?all=1 | Scoped list of Id, Names, State and Image |
| /containers/{hex-id}/json | Only RestartCount and Config.Tty |
| /containers/{hex-id}/logs?stdout=1&stderr=1&tail=6 | Opt-in container logs, plain TTY or multiplexed Docker frames |

Do not forward complete inspect records, environment variables or mounts. Restrict log access at the proxy as well as the agent. Limit access to the proxy to the intended local account. Never mount docker.sock into the Sentinel control plane.

## Known limits

The preview has no built-in public TLS listener, comprehensive account recovery, single sign-on, configurable role matrix or encrypted application-level storage. A compromised agent can misreport its own telemetry. Human review is mandatory before acting on any recommendations.
