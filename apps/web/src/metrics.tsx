import { useI18n } from "./i18n";
import { useState } from "react";
import {
  Activity,
  Box,
  ChevronRight,
  ScanSearch,
  Server,
  TriangleAlert,
} from "lucide-react";
import { type Host, type Data, health } from "./core";

const keys = ["cpu", "ram", "disk"] as const;
const labels = ["CPU", "Memory", "Disk"];
const colors = ["#4ae1c0", "#ae92ff", "#f6b55d"];
export function Chart({
  host,
  children,
}: {
  host: Host;
  children?: React.ReactNode;
}) {
  const { t, russian, locale, decimal, time, date } = useI18n();
  const [minutes, setMinutes] = useState(60);
  const [cursor, setCursor] = useState<number>();
  const end = host.history.at(-1)?.at ?? 0;
  const points = host.history.filter((p) => end - p.at <= minutes * 60);
  const start = points[0]?.at ?? end;
  const x = (at: number) => (1000 * (at - start)) / (end - start || 1);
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
        <div className="row chart-controls">
          {children}
          <select
            aria-label={t("Chart time range")}
            value={minutes}
            onChange={(e) => setMinutes(+e.target.value)}
          >
            {[15, 30, 60].map((m) => (
              <option key={m} value={m}>
                {m} {t("min")}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="legend">
        {keys.map((k, i) => (
          <span key={k}>
            <b style={{ background: colors[i] }} />
            {t(labels[i])}{" "}
            <strong>{point ? decimal(point[k]) + "%" : "—"}</strong>
          </span>
        ))}
      </div>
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
                      <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                        <stop stopColor={colors[i]} stopOpacity=".16" />
                        <stop
                          offset="100%"
                          stopColor={colors[i]}
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    {points.length > 1 && (
                      <path
                        d={path + " L1000 200 H0 Z"}
                        fill={"url(#" + key + ")"}
                      />
                    )}
                    <path
                      d={path}
                      fill="none"
                      stroke={colors[i]}
                      strokeWidth="2.2"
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
                  background: colors[i],
                  left: x(point.at) / 10 + "%",
                  top: 100 - point[k] + "%",
                }}
              />
            ))}
            {cursor !== undefined && (
              <div className="cross" style={{ left: x(point.at) / 10 + "%" }}>
                <small>{date(point.at)}</small>
              </div>
            )}
          </div>
          <div className="ticks">
            {(start === end ? [0] : [0, 1, 2, 3, 4]).map((i) => (
              <span key={i}>{time(start + ((end - start) * i) / 4)}</span>
            ))}
          </div>
          <details>
            <summary>
              {t("View samples ·")} {points.length}
            </summary>
            <div className="samples">
              {points
                .slice()
                .reverse()
                .map((p) => (
                  <div key={p.at}>
                    {new Date(p.at * 1000).toLocaleTimeString(locale)} · CPU{" "}
                    {decimal(p.cpu)}
                    {t("% · RAM")} {decimal(p.ram)}
                    {t("% · Disk")} {decimal(p.disk)}%
                  </div>
                ))}
            </div>
          </details>
        </>
      ) : (
        <p>{t("Waiting for the first sample.")}</p>
      )}
    </section>
  );
}
export function Overview({
  data,
  go,
}: {
  data: Data;
  go: (path: string) => void;
}) {
  const { t, russian } = useI18n();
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
  const states = data.agents.map((h) => health(h, live));
  const categories = ["Healthy", "Degraded", "Offline", "Waiting"];
  const counts = categories.map((s) => states.filter((x) => x === s).length);
  const palette = ["#49d7af", "#f1b658", "#f97a87", "#8395b1"];
  const stats = [
    {
      title: "Hosts",
      icon: Server,
      n: states.length,
      label: russian ? "В норме — " + counts[0] : counts[0] + " healthy",
      path: "Infrastructure",
    },
    {
      title: "Containers",
      icon: Box,
      n: cs.length,
      label: russian
        ? "Запущено — " + cs.filter((c) => c.state === "running").length
        : cs.filter((c) => c.state === "running").length + " running",
      path: "Containers",
    },
    {
      title: "Active incidents",
      icon: TriangleAlert,
      n: live.length,
      label: russian
        ? "Критических — " +
          live.filter((i) => i.severity === "critical").length
        : live.filter((i) => i.severity === "critical").length + " critical",
      path: "Incidents",
    },
    {
      title: "Investigations",
      icon: ScanSearch,
      n: data.investigations.length,
      label: russian
        ? "Завершено — " +
          data.investigations.filter((r) => r.status === "completed").length
        : data.investigations.filter((r) => r.status === "completed").length +
          " completed",
      path: "Investigations",
    },
  ];
  return (
    <>
      <div className="stats">
        {stats.map(({ icon: Icon, ...s }) => (
          <button
            key={s.title}
            className="panel stat"
            onClick={() => go(s.path)}
          >
            <div className="row">
              <Icon size={18} />
              {t(s.title)}
            </div>
            <div className="row">
              <strong>{s.n}</strong>
              <small>{s.label}</small>
            </div>
          </button>
        ))}
      </div>
      {a && (
        <div className="charts">
          <Chart host={a}>
            <select
              className="hostpick"
              aria-label={t("Chart host")}
              value={a.id}
              onChange={(e) => setId(e.target.value)}
            >
              {data.agents.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.hostname}
                  {h.demo ? " · " + t("Demo") : ""}
                </option>
              ))}
            </select>
          </Chart>
          <section className="panel health">
            <div className="spread">
              <h2>{t("Host health")}</h2>
              <button className="link" onClick={() => go("Infrastructure")}>
                {t("View hosts")}
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="donut">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                {counts.map(
                  (n, i) =>
                    n > 0 && (
                      <circle
                        key={i}
                        cx="60"
                        cy="60"
                        r="51"
                        fill="none"
                        pathLength={100}
                        strokeWidth={12}
                        stroke={palette[i]}
                        strokeDasharray={
                          Math.max(
                            0.1,
                            (n * 100) / states.length -
                              (n === states.length ? 0 : 0.8),
                          ) + " 100"
                        }
                        strokeDashoffset={
                          (-counts.slice(0, i).reduce((s, v) => s + v, 0) *
                            100) /
                          states.length
                        }
                      />
                    ),
                )}
              </svg>
              <div>
                <strong>{states.length}</strong>
                <small>{t("Total hosts")}</small>
              </div>
            </div>
            <div className="split">
              {categories.map((s, i) => (
                <div key={s} className="spread">
                  <span>
                    <b style={{ background: palette[i] }} />
                    {t(s)}
                  </span>
                  <strong>{counts[i]}</strong>
                </div>
              ))}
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
