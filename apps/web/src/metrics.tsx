import { useI18n } from "./i18n";
import { useRef, useState, useId } from "react";
import {
  Activity,
  Box,
  OctagonAlert,
  ArrowUpRight,
  ChartLine,
  Table2,
  ChevronRight,
  ScanSearch,
  Server,
  TriangleAlert,
} from "lucide-react";
import { type Host, type Data, health } from "./core";

const keys = ["cpu", "ram", "disk"] as const;
const labels = ["CPU", "Memory", "Disk"];
const colors = [
  "var(--series-cpu)",
  "var(--series-memory)",
  "var(--series-disk)",
];
export const limit = { cpu: 90, ram: 90, disk: 95 };
type Metric = (typeof keys)[number];
const danger = "var(--danger)";
export function Chart({
  host,
  incidentAt,
}: {
  host: Pick<Host, "history" | "hostname">;
  incidentAt?: number;
}) {
  const gradient = useId();
  const { t, russian, locale, decimal, time, date } = useI18n();
  const [minutes, setMinutes] = useState(60);
  const [cursor, setCursor] = useState<number>();
  const end = host.history.at(-1)?.at ?? 0;
  const points = host.history.filter((p) => end - p.at <= minutes * 60);
  const start = points[0]?.at ?? end;
  const x = (at: number) => (1000 * (at - start)) / (end - start || 1);
  const latest = points.at(-1);
  const point =
    cursor === undefined
      ? points.at(-1)
      : points.reduce<(typeof points)[number] | undefined>(
          (best, p) =>
            !best || Math.abs(x(p.at) - cursor) < Math.abs(x(best.at) - cursor)
              ? p
              : best,
          undefined,
        );
  return (
    <section className="panel chart">
      <div className="spread">
        <h2>{t("Resource usage")}</h2>
        <div className="period" role="group" aria-label={t("Chart time range")}>
          {[15, 30, 60].map((m) => (
            <button
              key={m}
              aria-pressed={minutes === m}
              onClick={() => setMinutes(m)}
            >
              {m} {t("min")}
            </button>
          ))}
        </div>
      </div>
      <div className="plot-host" aria-live="polite">
        <ChartLine size={15} />
        <strong>{host.hostname}</strong>
        <span>
          {russian
            ? "Последние " + minutes + " мин"
            : "Last " + minutes + " min"}
        </span>
      </div>
      <div className="legend">
        {keys.map((k, i) => (
          <span key={k}>
            <b style={{ background: colors[i] }} />
            {t(labels[i])}{" "}
            <strong className={latest && latest[k] >= limit[k] ? "hot" : ""}>
              {latest ? decimal(latest[k]) + "%" : "—"}
            </strong>
          </span>
        ))}
      </div>
      {latest && keys.some((k) => latest[k] >= limit[k]) && (
        <div className="level">
          <TriangleAlert size={14} />
          {t("Critical level")} ·{" "}
          {keys
            .filter((k) => latest[k] >= limit[k])
            .map((k) => t(labels[keys.indexOf(k)]) + " ≥ " + limit[k] + "%")
            .join(", ")}
        </div>
      )}
      {point ? (
        <>
          <div
            className="plot"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setCursor(((e.clientX - r.left) * 1000) / r.width);
            }}
            onPointerLeave={() => setCursor(undefined)}
          >
            {[100, 75, 50, 25, 0].map((n) => (
              <div key={n} className="gridline" style={{ top: 100 - n + "%" }}>
                <span>{n}%</span>
              </div>
            ))}
            <svg
              viewBox="0 0 1000 200"
              preserveAspectRatio="none"
              role="img"
              aria-label={
                (russian
                  ? "Загрузка процессора, памяти и диска на сервере "
                  : "CPU, memory and disk percentages for ") + host.hostname
              }
            >
              {keys.map((key, i) => {
                const path = points
                  .map(
                    (p, j) =>
                      (j ? "L" : "M") + x(p.at) + "," + (200 - p[key] * 2),
                  )
                  .join(" ");
                return (
                  <g key={key}>
                    <defs>
                      <linearGradient
                        id={gradient + key}
                        gradientUnits="userSpaceOnUse"
                        x1="0"
                        x2="0"
                        y1="0"
                        y2="200"
                      >
                        <stop
                          offset={1 - limit[key] / 100}
                          stopColor={danger}
                        />
                        <stop
                          offset={1 - limit[key] / 100}
                          stopColor={colors[i]}
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d={path}
                      fill="none"
                      stroke={"url(#" + gradient + key + ")"}
                      strokeWidth="2"
                      strokeDasharray={i === 2 ? "5 4" : undefined}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}
            </svg>
            {keys.map((k, i) => (
              <i
                className="mark"
                key={k}
                style={{
                  background: point[k] >= limit[k] ? danger : colors[i],
                  left: x(point.at) / 10 + "%",
                  top: 100 - point[k] + "%",
                }}
              />
            ))}
            {incidentAt !== undefined &&
              incidentAt >= start &&
              incidentAt <= end && (
                <i
                  className="incident-marker"
                  style={{ left: x(incidentAt) / 10 + "%" }}
                />
              )}
            {cursor !== undefined && (
              <div className="cross" style={{ left: x(point.at) / 10 + "%" }}>
                <div
                  className="readout"
                  style={x(point.at) > 500 ? { right: 6 } : { left: 6 }}
                >
                  <strong>
                    {new Date(point.at * 1000).toLocaleTimeString(locale)}
                  </strong>
                  {keys.map((k, i) => (
                    <div key={k}>
                      {t(labels[i])}{" "}
                      <b className={point[k] >= limit[k] ? "hot" : ""}>
                        {decimal(point[k])}%
                      </b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="ticks">
            {(start === end ? [0] : [0, 1, 2, 3, 4]).map((i) => (
              <span key={i}>{time(start + ((end - start) * i) / 4)}</span>
            ))}
          </div>
          {incidentAt !== undefined && (
            <small className="incident-at">
              {russian ? "Срабатывание" : "Triggered"} · {date(incidentAt)}
              {(incidentAt < start || incidentAt > end) &&
                (russian ? " · вне диапазона" : " · outside range")}
            </small>
          )}
          <div className="date-window">
            {date(start)} – {date(end)}
          </div>
          <details>
            <summary>
              <Table2 size={15} />
              {t("Data table")} · {points.length}
            </summary>
            <div className="samples">
              <table>
                <thead>
                  <tr>
                    <th>{t("Time")}</th>
                    {labels.map((l) => (
                      <th key={l}>{t(l)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {points
                    .slice()
                    .reverse()
                    .map((p) => (
                      <tr key={p.at}>
                        <td>{new Date(p.at * 1000).toLocaleString(locale)}</td>
                        {keys.map((k) => (
                          <td key={k} className={p[k] >= limit[k] ? "hot" : ""}>
                            {decimal(p[k])}%
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p>{t("Waiting for the first sample.")}</p>
      )}
    </section>
  );
}
export function pendingReviews(data: Data) {
  // Dashboard runs arrive newest first. A superseded plan needs no review.
  const seen = new Set<string>();
  const activeIds = new Set(
    data.incidents.filter((i) => i.status !== "resolved").map((i) => i.id),
  );
  return data.investigations.filter((r) => {
    if (!activeIds.has(r.incident_id) || seen.has(r.incident_id)) return false;
    seen.add(r.incident_id);
    return r.status === "completed" && !r.approved_at;
  });
}
export function Overview({
  data,
  go,
}: {
  data: Data;
  go: (path: string) => void;
}) {
  const { t, russian, titleOf, decimal } = useI18n();
  const chart = useRef<HTMLDivElement>(null);
  const [id, setId] = useState("");
  const a =
    data.agents.find((h) => h.id === id) ??
    data.agents.find(
      (h) =>
        h.id ===
        (
          data.incidents.find(
            (i) =>
              i.status !== "resolved" &&
              ["ram", "cpu", "disk"].includes(i.kind),
          ) ?? data.incidents[0]
        )?.agent_id,
    ) ??
    data.agents[0];
  const live = data.incidents.filter((i) => i.status !== "resolved");
  const cs = data.agents.flatMap((h) => h.containers);
  const priority = {
    Critical: 0,
    Offline: 1,
    Degraded: 2,
    Waiting: 3,
    Healthy: 4,
  };
  const critical = live.filter((i) => i.severity === "critical");
  const hosts = data.agents
    .map((host) => {
      const state = critical.some((i) => i.agent_id === host.id)
        ? ("Critical" as const)
        : health(host, live);
      const sample = host.history.at(-1);
      const metric = keys.reduce<Metric>(
        (best, k) =>
          sample && sample[k] / limit[k] > sample[best] / limit[best]
            ? k
            : best,
        "cpu",
      );
      const value = sample?.[metric];
      return {
        host,
        state,
        metric,
        value,
        score: (value ?? 0) / limit[metric],
      } as const;
    })
    .sort((a, b) => priority[a.state] - priority[b.state] || b.score - a.score);
  const healthy = hosts.filter((h) => h.state === "Healthy").length;
  const review = pendingReviews(data).length;
  const stats = [
    {
      title: "Hosts",
      icon: Server,
      n: hosts.length,
      part: healthy,
      caption: russian ? "В норме" : "healthy",
      path: "Infrastructure",
    },
    {
      title: "Containers",
      icon: Box,
      n: cs.length,
      part: cs.filter((c) => c.state === "running").length,
      caption: russian ? "Запущено" : "running",
      path: "Containers",
    },
    {
      title: "Active incidents",
      icon: TriangleAlert,
      n: live.length,
      part: live.filter((i) => i.severity === "critical").length,
      caption: russian ? "Критических" : "critical",
      path: "Incidents",
    },
    {
      title: "Investigations",
      icon: ScanSearch,
      n: review,
      part: 0,
      caption: t("Awaiting review"),
      path: review ? "Investigations/review" : "Investigations",
    },
  ];
  return (
    <>
      {critical.length > 0 && (
        <section className="alarm-stack" aria-label={t("Critical incident")}>
          {critical.map((i) => (
            <button
              className="alarm"
              key={i.id}
              onClick={() => go("Incidents/" + i.id)}
            >
              <OctagonAlert size={21} />
              <span>{t("Critical incident")}</span>
              <strong>{titleOf(i)}</strong>
              <span className="alarm-host">
                {data.agents.find((h) => h.id === i.agent_id)?.hostname ??
                  t("Removed host")}
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
      )}
      <div className="stats">
        {stats.map(({ icon: Icon, ...s }) => (
          <button
            key={s.title}
            className={
              s.path === "Incidents" && s.part ? "stat has-critical" : "stat"
            }
            onClick={() => go(s.path)}
          >
            <div className="spread">
              <Icon size={17} />
              <span>{t(s.title)}</span>
              <ArrowUpRight className="stat-arrow" size={15} />
            </div>
            <div className="row">
              <strong>{s.n}</strong>
              {s.path === "Infrastructure" ? (
                <small className="breakdown">
                  <span>
                    <i className="signal healthy" />
                    {t("Healthy")} · {healthy}
                  </span>
                  <span>
                    <i className="signal degraded" />
                    {russian ? "Проблемы" : "Issues"} · {hosts.length - healthy}
                  </span>
                </small>
              ) : (
                <small>
                  {s.title === "Investigations"
                    ? s.caption
                    : russian
                      ? s.caption + " — " + s.part
                      : s.part + " " + s.caption}
                </small>
              )}
            </div>
          </button>
        ))}
      </div>
      {a && (
        <div className="charts" ref={chart}>
          <Chart host={a} />
          <section className="panel health">
            <div className="spread">
              <h2>{t("Host health")}</h2>
              <button className="link" onClick={() => go("Infrastructure")}>
                {t("View hosts")}
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="fleet">
              {hosts.map(({ host, state, metric, value, score }) => {
                const samples = host.history.slice(-30);
                const color =
                  score >= 1 ? danger : colors[keys.indexOf(metric)];
                const status =
                  state === "Critical" ? t("Critical incident") : t(state);
                return (
                  <button
                    key={host.id}
                    className="machine"
                    aria-pressed={host.id === a.id}
                    onClick={() => {
                      setId(host.id);
                      if (window.matchMedia("(max-width: 800px)").matches) {
                        chart.current
                          ?.querySelector<HTMLButtonElement>(
                            ".period [aria-pressed=true]",
                          )
                          ?.focus({ preventScroll: true });
                        chart.current?.scrollIntoView({ block: "start" });
                      }
                    }}
                    title={
                      host.hostname +
                      " · " +
                      status +
                      " · " +
                      t(labels[keys.indexOf(metric)])
                    }
                  >
                    {state === "Critical" ? (
                      <OctagonAlert
                        className="hot"
                        size={16}
                        aria-label={status}
                      />
                    ) : (
                      <span
                        className={"signal " + state.toLowerCase()}
                        aria-label={status}
                        role="img"
                      />
                    )}
                    <span className="hostname">{host.hostname}</span>
                    <svg
                      viewBox="0 0 90 30"
                      style={{ color }}
                      aria-hidden="true"
                    >
                      {samples.length > 1 && (
                        <polyline
                          points={samples
                            .map(
                              (p, i) =>
                                (i * 89) / (samples.length - 1) +
                                "," +
                                (29 - p[metric] * 0.28),
                            )
                            .join(" ")}
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      )}
                    </svg>
                    <span className={"cpu" + (score >= 1 ? " hot" : "")}>
                      {value === undefined
                        ? "—"
                        : (metric === "disk"
                            ? t("Disk")
                            : t(metric.toUpperCase())) +
                          " " +
                          decimal(value) +
                          "%"}
                    </span>
                    {host.id === a.id ? (
                      <ChartLine size={15} aria-label={t("On chart")} />
                    ) : (
                      <ChevronRight size={13} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="health-key">
              {Object.keys(priority)
                .reverse()
                .map((state) => {
                  const count = hosts.filter((h) => h.state === state).length;
                  return (
                    count > 0 && (
                      <span key={state}>
                        {state === "Critical" ? (
                          <OctagonAlert className="hot" size={14} />
                        ) : (
                          <i className={"signal " + state.toLowerCase()} />
                        )}
                        {state === "Critical"
                          ? russian
                            ? "Критично"
                            : "Critical"
                          : t(state)}{" "}
                        <strong>{count}</strong>
                      </span>
                    )
                  );
                })}
            </div>
          </section>
        </div>
      )}
      {!a && (
        <div className="panel empty">
          <Activity />
          <h2>{t("Connect your first Linux host")}</h2>
          <p>
            {t(
              "Add a host to start collecting metrics, or load six demo hosts and three incidents.",
            )}
          </p>
        </div>
      )}
    </>
  );
}
