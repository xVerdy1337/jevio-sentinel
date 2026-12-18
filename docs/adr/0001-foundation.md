# ADR 0001 — Detection before inference

Accepted for the v0.1 development preview.

A Go process samples Linux locally and initiates outbound connections. Every ten seconds it records the host sample and optional Docker state, with a separate heartbeat every thirty seconds. The FIFO spool keeps at most 360 sample files. The API ignores observations older than or equal to the latest accepted timestamp. Hosts must keep accurate clocks.

FastAPI handles registration, authentication and deterministic detection. Each active alert has a unique workspace fingerprint. An incident captures a bounded snapshot, including up to sixty samples, observed container state and sanitized log tails. The API stores the last 360 samples for the dashboard. PostgreSQL stores workflow state and short histories, while OpenTelemetry routes longer-lived metrics and logs to Prometheus and Loki. The UI reads the bounded history. Export is best-effort and independent of incident creation.

Redis Streams wakes a separate worker. The database is authoritative for pending jobs. A conditional update claims each investigation. The worker can resume an abandoned run from stored executions. The lightweight SQLite mode is intended for one local API process. CPU, disk and memory thresholds are fixed for this preview. Container counters are cumulative, so a restart may predate the incident.

Specialists run sequentially to bound resource use with one local model. The evidence endpoint reconstructs records from an immutable snapshot. The final RCA is constrained to a set of candidates derived from the snapshot. Reviewers see the measurements, supporting IDs, model or fallback, risk and recovery steps. Approval is persisted as an audit event. No execution channel exists.

The preview uses one administrator and one workspace per installation. PostgreSQL tables carry workspace IDs. Separate organizations, advanced permissions, long-term query interfaces and distributed worker scaling require additional validation.
