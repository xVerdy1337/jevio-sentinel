import { OctagonAlert, TriangleAlert, Info } from "lucide-react";
import {
  keys,
  limit,
  offline,
  type Data,
  type Incident,
  type Host,
} from "./core";
import { useI18n } from "./i18n";

export function Elapsed({ since, now }: { since: number; now: number }) {
  const { russian, locale } = useI18n();
  const minutes = Math.max(0, Math.floor((now / 1000 - since) / 60));
  const hours = Math.floor(minutes / 60);
  const created = new Date(since * 1000);
  return (
    <time
      dateTime={created.toISOString()}
      title={created.toLocaleString(locale)}
    >
      {hours > 0 && hours + (russian ? " ч " : " h ")}
      {minutes === 0 ? "<1" : minutes % 60}
      {russian ? " мин" : " min"}
    </time>
  );
}

function Current({
  host,
  incident,
  container,
  now,
}: {
  host?: Host;
  incident: Incident;
  container?: string;
  now: number;
}) {
  const { t, russian, decimal } = useI18n();
  const missing = russian ? "Нет данных" : "No data";
  if (!host) return missing;
  if (offline(host, now)) return t("Offline");
  const key = keys.find((k) => k === incident.kind);
  if (key) {
    const value = host.history.at(-1)?.[key];
    if (value === undefined) return missing;
    return (
      <>
        <strong className={value >= limit[key] ? "exceeded" : ""}>
          {Number.isInteger(value) ? value : decimal(value)}%
        </strong>
        {russian ? " из " : " of "}
        {limit[key]}%
      </>
    );
  }
  if (container) {
    const current = host.containers.find((c) => c.name === container);
    if (!current) return missing;
    if (current.state === "exited" || current.state === "dead")
      return (
        <strong className="hot">
          {russian ? "Не запущен" : "Not running"}
        </strong>
      );
    return t(current.state);
  }
  return missing;
}

export function ActiveIncidents({
  data,
  live,
  now,
  busy,
  action,
}: {
  data: Data;
  live: Incident[];
  now: number;
  busy: boolean;
  action: (path: string) => Promise<boolean>;
}) {
  const { t, russian, titleOf } = useI18n();
  const hosts = new Map(data.agents.map((host) => [host.id, host]));
  const current = russian ? "Сейчас" : "Now";
  const duration = russian ? "Длится" : "Duration";
  return (
    <section className="panel list active-list">
      <div className="spread heading">
        <h2>
          {t("Active incidents")} <span>· {live.length}</span>
        </h2>
        <a href="#Incidents">{t("Incident history")}</a>
      </div>
      {!live.length ? (
        <p className="empty">{t("No active incidents.")}</p>
      ) : (
        <>
          <div className="active-head" aria-hidden="true">
            <span>{t("Incident")}</span>
            <span>{current}</span>
            <span>{duration}</span>
          </div>
          {live.map((i) => {
            const host = hosts.get(i.agent_id);
            const owner = data.assignees[i.id];
            const container =
              i.kind === "crash" || i.kind === "restart"
                ? i.title.split(" · ").slice(1).join(" · ")
                : undefined;
            const title = container ? t(i.title.split(" · ")[0]) : titleOf(i);
            const severity = t("Severity") + " · " + t(i.severity);
            const Icon =
              i.severity === "critical"
                ? OctagonAlert
                : i.severity === "medium"
                  ? TriangleAlert
                  : Info;
            const context =
              (host?.hostname ?? t("Removed host")) +
              (container ? " · " + container : "");
            return (
              <div key={i.id} className="active-row" data-severity={i.severity}>
                <a className="active-link" href={"#Incidents/" + i.id}>
                  <span className="active-subject">
                    <span
                      className="severity-mark"
                      title={severity}
                      role="img"
                      aria-label={severity}
                    >
                      {i.severity === "high" ? (
                        <i className="signal degraded" />
                      ) : (
                        <Icon size={16} />
                      )}
                    </span>
                    <span>
                      <strong>{title}</strong>
                      <small>{context}</small>
                    </span>
                  </span>
                  <span className="active-value">
                    <span className="active-label">{current} </span>
                    <Current
                      host={host}
                      incident={i}
                      container={container}
                      now={now}
                    />
                  </span>
                  <span className="active-duration">
                    <span className="active-label">{duration} </span>
                    <Elapsed since={i.created_at} now={now} />
                  </span>
                  <span className="active-owner">
                    {i.status !== "open" && (
                      <span>
                        {owner && <strong>{owner}</strong>}
                        <small>
                          {i.status === "acknowledged"
                            ? t("In progress")
                            : t(i.status)}
                        </small>
                      </span>
                    )}
                  </span>
                </a>
                {i.status === "open" && (
                  <button
                    className="take-incident"
                    disabled={busy}
                    aria-label={
                      t("Acknowledge") + " · " + title + " · " + context
                    }
                    onClick={() => action("incidents/" + i.id + "/acknowledge")}
                  >
                    {t("Acknowledge")}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
