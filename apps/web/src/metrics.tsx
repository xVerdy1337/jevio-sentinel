import { useI18n } from "./i18n";
import { useContentTransition } from "./useContentTransition";
import { useEffect, useRef, useState, useId } from "react";
import {
  OctagonAlert,
  CircleDot,
  CircleCheck,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  TriangleAlert,
} from "lucide-react";
import { type Host, type Data, health, keys, limit } from "./core";
import { ActiveIncidents, Elapsed } from "./active-incidents";

const ranges = [15, 30, 60];

const labels = ["CPU", "Memory", "Disk"];
const colors = [
  "var(--series-cpu)",
  "var(--series-memory)",
  "var(--series-disk)",
];

type Metric = (typeof keys)[number];
const warning = "var(--warning)";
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
  const plot = useContentTransition<SVGSVGElement>(
    host.hostname + "/" + minutes,
    "plot",
  );
  const [cursor, setCursor] = useState<number>();
  const end = host.history.at(-1)?.at ?? 0;
  const points = host.history.filter((p) => end - p.at <= minutes * 60);
  const [offset, setOffset] = useState(0);
  const size = 8;
  const first = Math.min(
    offset,
    Math.max(0, Math.floor((points.length - 1) / size) * size),
  );
  const last = Math.min(first + size, points.length);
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
          <span
            aria-hidden="true"
            style={{
              transform: `translateX(${ranges.indexOf(minutes) * 100}%)`,
            }}
          />
          {ranges.map((m, index) => (
            <button
              key={m}
              aria-pressed={minutes === m}
              tabIndex={minutes === m ? 0 : -1}
              onKeyDown={(event) => {
                const step =
                  event.key === "ArrowRight"
                    ? 1
                    : event.key === "ArrowLeft"
                      ? -1
                      : 0;
                if (!step) return;
                event.preventDefault();
                const next = (index + step + ranges.length) % ranges.length;
                const buttons =
                  event.currentTarget.parentElement?.querySelectorAll("button");
                buttons?.[next].focus();
              }}
              onClick={() => {
                setMinutes(m);
                setOffset(0);
              }}
            >
              {m} {t("min")}
            </button>
          ))}
        </div>
      </div>
      <strong className="plot-host" aria-live="polite">
        {host.hostname}
      </strong>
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
      {latest && (
        <div className="level">
          {russian ? "Пороги" : "Thresholds"} · CPU / {t("Memory")} {limit.cpu}%
          · {t("Disk")} {limit.disk}%
          {keys
            .filter((k) => latest[k] >= limit[k])
            .map((k) => (
              <strong key={k} className="hot">
                <TriangleAlert size={14} />
                {t(labels[keys.indexOf(k)])} ≥ {limit[k]}%
              </strong>
            ))}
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
            <div
              className="gridline threshold"
              style={{ top: 100 - limit.cpu + "%" }}
            >
              <span>{limit.cpu}%</span>
            </div>
            {[100, 75, 50, 25, 0].map((n) => (
              <div key={n} className="gridline" style={{ top: 100 - n + "%" }}>
                <span>{n}%</span>
              </div>
            ))}
            <svg
              ref={plot}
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
                          stopColor={warning}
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
                  background: point[k] >= limit[k] ? warning : colors[i],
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
          <details
            className="sample-details"
            key={host.hostname}
            onToggle={(e) => {
              if (e.currentTarget.open) setOffset(0);
            }}
          >
            <summary>
              <ChevronRight size={14} aria-hidden="true" />
              {russian ? "Замеры" : "Samples"} <span>{points.length}</span>
              <time>
                {date(start)} –{" "}
                {new Date(start * 1000).toDateString() ===
                new Date(end * 1000).toDateString()
                  ? time(end)
                  : date(end)}
              </time>
            </summary>
            <div className="samples">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t("Time")}</th>
                    {labels.map((l, j) => (
                      <th scope="col" key={l}>
                        <i style={{ background: colors[j] }} />
                        {t(l)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody key={first}>
                  {points
                    .slice(points.length - last, points.length - first)
                    .reverse()
                    .map((p) => (
                      <tr key={p.at}>
                        <td>
                          <time
                            title={new Date(p.at * 1000).toLocaleString(locale)}
                          >
                            {new Date(p.at * 1000).toLocaleTimeString(locale, {
                              hour12: false,
                            })}
                          </time>
                        </td>
                        {keys.map((k) => (
                          <td key={k} className={p[k] >= limit[k] ? "hot" : ""}>
                            {decimal(p[k])}%
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
              {points.length > size && (
                <div className="sample-pages">
                  <span aria-live="polite">
                    {first + 1}–{last} {russian ? "из" : "of"} {points.length}
                  </span>
                  <button
                    aria-label={
                      russian ? "Более новые замеры" : "Newer samples"
                    }
                    disabled={!first}
                    onClick={() => setOffset(first - size)}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    aria-label={
                      russian ? "Более ранние замеры" : "Older samples"
                    }
                    disabled={last === points.length}
                    onClick={() => setOffset(first + size)}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              )}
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
function counted(n: number, forms: [string, string, string]) {
  const plural = new Intl.PluralRules("ru").select(n);
  return n + " " + forms[plural === "one" ? 0 : plural === "few" ? 1 : 2];
}

export function Overview({
  data,
  go,
  action,
  busy,
}: {
  action: (path: string) => Promise<boolean>;
  busy: boolean;
  data: Data;
  go: (path: string) => void;
}) {
  const { t, russian, titleOf, decimal } = useI18n();
  const chart = useRef<HTMLDivElement>(null);
  const [id, setId] = useState("");
  const [showHealthy, setShowHealthy] = useState(false);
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
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const severity = { critical: 0, high: 1, medium: 2, low: 3 };
  const live = data.incidents
    .filter((i) => i.status !== "resolved")
    .sort(
      (a, b) =>
        severity[a.severity] - severity[b.severity] ||
        a.created_at - b.created_at,
    );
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
      const issues = live.filter((i) => i.agent_id === host.id);
      const issue = issues[0];
      const state: keyof typeof priority =
        issue?.severity === "critical"
          ? ("Critical" as const)
          : health(host, issues);
      const sample = host.history.at(-1);
      const metric =
        state === "Healthy"
          ? keys.reduce<Metric>(
              (best, key) =>
                sample && sample[key] > sample[best] ? key : best,
              "cpu",
            )
          : state === "Offline"
            ? undefined
            : keys.find((k) => k === issue?.kind);
      const value = metric && sample?.[metric];
      return { host, state, issue, metric, value, extra: issues.length - 1 };
    })
    .sort(
      (a, b) =>
        priority[a.state] - priority[b.state] ||
        (b.value ?? 0) - (a.value ?? 0),
    );
  const attention = hosts.filter((h) => h.state !== "Healthy");
  const healthy = hosts.filter((h) => h.state === "Healthy");
  const collapseHealthy = hosts.length > 8 && healthy.length > 0;
  const percent = (n: number) =>
    (Number.isInteger(n) ? String(n) : decimal(n)) + "%";
  function hostRow({
    host,
    state,
    issue,
    metric,
    value,
    extra,
  }: (typeof hosts)[number]) {
    const status = state === "Critical" ? t("Critical incident") : t(state);
    const select =
      (russian ? "Показать на графике" : "Show on chart") +
      " · " +
      host.hostname;
    const label = metric && t(labels[keys.indexOf(metric)]);
    const reason =
      state === "Offline" || !issue
        ? status
        : issue.kind === "crash" &&
            issue.title.startsWith("Container stopped · ")
          ? (russian ? "Остановлен " : "Stopped ") +
            issue.title.slice("Container stopped · ".length)
          : titleOf(issue);
    const elevated = metric && value !== undefined && value >= limit[metric];
    return (
      <div key={host.id} className="host-row">
        <button
          className="machine"
          aria-pressed={a?.id === host.id}
          title={select}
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
        >
          {state === "Critical" ? (
            <OctagonAlert className="hot" size={15} aria-label={status} />
          ) : (
            <span
              className={"signal " + state.toLowerCase()}
              role="img"
              aria-label={status}
            />
          )}
          <span className="hostname">
            <span className="sr-only">
              {russian ? "Показать на графике" : "Show on chart"}{" "}
            </span>
            {host.hostname}
          </span>
          {state === "Healthy" ? (
            <span className="peak">
              {label} {value !== undefined && percent(value)}
            </span>
          ) : (
            <>
              {metric && value !== undefined && (
                <strong className={elevated ? "hot" : ""}>
                  {percent(value)}
                </strong>
              )}
              <span className="host-reason">
                {elevated ? (
                  <>
                    {label}
                    <span className="load-track" aria-hidden="true">
                      <span style={{ width: value + "%" }} />
                    </span>
                  </>
                ) : (
                  <span>{reason}</span>
                )}
                {extra > 0 && <span>+{extra}</span>}
              </span>
            </>
          )}
        </button>
        <a
          href={"#Infrastructure/" + host.id}
          title={t("Open host")}
          aria-label={t("Open host") + " · " + host.hostname}
        >
          <ArrowUpRight size={17} />
        </a>
      </div>
    );
  }
  const stopped = cs.filter(
    (c) => c.state === "exited" || c.state === "dead",
  ).length;
  const running = cs.filter((c) => c.state === "running").length;
  const summary = Object.keys(priority)
    .reverse()
    .map((state) => {
      const n = hosts.filter((h) => h.state === state).length;
      if (!n) return null;
      const label =
        state === "Critical"
          ? russian
            ? counted(n, ["критичный", "критичных", "критичных"])
            : n + " critical"
          : state === "Degraded"
            ? russian
              ? counted(n, [
                  "предупреждение",
                  "предупреждения",
                  "предупреждений",
                ])
              : n + " warning" + (n === 1 ? "" : "s")
            : n + " " + t(state).toLocaleLowerCase();
      return (
        <span key={state}>
          {state === "Critical" ? (
            <OctagonAlert className="hot" size={14} />
          ) : (
            <i className={"signal " + state.toLowerCase()} />
          )}
          {label}
        </span>
      );
    });
  const review = pendingReviews(data).length;
  const priorityClass = critical.length
    ? "urgent"
    : live.length
      ? "pending"
      : "clear";
  return (
    <>
      {critical.length > 0 && (
        <section className="alarm-stack" aria-label={t("Critical incident")}>
          {critical.map((i) => {
            const host = data.agents.find((h) => h.id === i.agent_id);
            const down = host?.containers.filter(
              (c) => c.state === "exited" || c.state === "dead",
            ).length;
            const container =
              i.kind === "crash" && i.title.startsWith("Container stopped · ")
                ? i.title.slice("Container stopped · ".length)
                : "";
            const owner = data.assignees[i.id];
            const Status = i.status === "confirmed" ? CircleCheck : CircleDot;
            return (
              <div className="alarm" key={i.id}>
                <OctagonAlert
                  className="alarm-icon"
                  size={18}
                  aria-label={t("Critical incident")}
                />
                <div className="alarm-info">
                  <div className="alarm-title">
                    <strong>
                      {container ? (
                        <>
                          {russian
                            ? "Остановлен контейнер "
                            : "Container stopped · "}
                          <span
                            style={{
                              display: "inline-block",
                              maxWidth: "100%",
                            }}
                          >
                            {container}
                          </span>
                        </>
                      ) : (
                        titleOf(i)
                      )}
                    </strong>
                    {i.status !== "open" && (
                      <span className="alarm-owner">
                        <Status size={13} aria-hidden="true" />
                        <span>
                          {i.status === "acknowledged"
                            ? t("In progress")
                            : t(i.status)}
                          {owner && " · " + owner}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="alarm-meta">
                    <span>{host?.hostname ?? t("Removed host")}</span>
                    <Elapsed since={i.created_at} now={now} />
                    {i.kind === "crash" && host && !!down && (
                      <span>
                        {russian
                          ? "Остановлено " +
                            down +
                            " из " +
                            host.containers.length
                          : down + " of " + host.containers.length + " stopped"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="alarm-actions">
                  {i.status === "open" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        action("incidents/" + i.id + "/acknowledge")
                      }
                    >
                      {t("Acknowledge")}
                    </button>
                  )}
                  <a href={"#Incidents/" + i.id}>
                    {russian ? "Расследовать" : "Investigate"}
                  </a>
                </div>
              </div>
            );
          })}
        </section>
      )}
      <div className="stats">
        <button
          className={"stat incident-total " + priorityClass}
          onClick={() => go("Incidents")}
        >
          <strong>{live.length}</strong>
          <span>
            {t("Active incidents")}
            {live.length > 0 && (
              <small>
                {!critical.length
                  ? t("No critical incidents")
                  : russian
                    ? "Критических: " + critical.length
                    : critical.length + " critical"}
              </small>
            )}
          </span>
        </button>
        <button className="stat" onClick={() => go("Infrastructure")}>
          <span>
            {t("Hosts")} <strong>{hosts.length}</strong>
          </span>
          {hosts.length > 0 && <small className="breakdown">{summary}</small>}
        </button>
        <button className="stat" onClick={() => go("Containers")}>
          <span>
            {t("Containers")} <strong>{cs.length}</strong>
          </span>
          {stopped ? (
            <small className="hot">
              {russian
                ? counted(stopped, ["остановлен", "остановлено", "остановлено"])
                : stopped + " stopped"}
            </small>
          ) : (
            cs.length > 0 && (
              <small>
                {running === cs.length
                  ? t("All running")
                  : russian
                    ? "Запущено: " + running
                    : running + " running"}
              </small>
            )
          )}
        </button>
        <button
          className="stat"
          onClick={() =>
            go(review ? "Investigations/review" : "Investigations")
          }
        >
          <span>
            {t("Investigations")} {review > 0 && <strong>{review}</strong>}
          </span>
          <small>
            {t(review ? "Awaiting review" : "None awaiting review")}
          </small>
        </button>
      </div>
      {a && (
        <div className="charts" ref={chart}>
          <Chart host={a} />
          <section className="panel health">
            <div className="spread">
              <h2>{t("Host health")}</h2>
              <button className="link" onClick={() => go("Infrastructure")}>
                {t("View hosts")}
              </button>
            </div>
            {!!attention.length && (
              <div className="fleet-group">
                <h3>
                  {russian ? "Требуют внимания" : "Needs attention"} ·{" "}
                  {attention.length}
                </h3>
                <div className="fleet">{attention.map(hostRow)}</div>
              </div>
            )}
            {!!healthy.length && (
              <div className="fleet-group normal">
                {collapseHealthy ? (
                  <button
                    className="healthy-toggle"
                    aria-expanded={showHealthy}
                    onClick={() => setShowHealthy(!showHealthy)}
                  >
                    {t("Healthy")} · {healthy.length}
                    <ChevronRight size={15} />
                  </button>
                ) : (
                  <h3>
                    {t("Healthy")} · {healthy.length}
                  </h3>
                )}
                {(!collapseHealthy || showHealthy) && (
                  <div className="fleet">{healthy.map(hostRow)}</div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
      {(a || live.length > 0) && (
        <ActiveIncidents
          data={data}
          live={live}
          now={now}
          busy={busy}
          action={action}
        />
      )}
      {!a && (
        <div className="panel empty">
          <h2>{t("Connect your first Linux host")}</h2>
          <p>
            {t("You can also load a demo with six hosts and three incidents.")}
          </p>
        </div>
      )}
    </>
  );
}
