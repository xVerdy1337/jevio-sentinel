import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleCheck,
  TriangleAlert,
  CircleX,
  Undo2,
  ChevronDown,
  Activity,
  Box,
  Terminal,
  CircleDot,
} from "lucide-react";
import { api, message, type Run, type Incident, type Schema } from "./core";
import { useI18n } from "./i18n";
import { Chart } from "./metrics";
import { limit } from "./core";
type Action = (
  path: string,
  payload?: unknown,
  method?: string,
) => Promise<boolean>;
export function Investigate({
  runs,
  updated,
  r,
  i,
  action,
  busy,
}: {
  r?: Run;
  runs: Run[];
  updated: number;
  i: Incident;
  action: Action;
  busy: boolean;
}) {
  const { t, date, russian, locale, decimal, evidence, event, finding } =
    useI18n();
  const [history, setHistory] = useState<Schema["Point"][]>([]);
  const [facts, setFacts] = useState<Schema["Evidence"][]>([]);
  const [steps, setSteps] = useState<Schema["StepView"][]>([]);
  const [timeline, setTimeline] = useState<Schema["EventView"][]>([]);
  const [failure, fail] = useState("");
  useEffect(() => {
    let keep = true;
    const root = "investigations/" + r?.id;
    Promise.all([
      api<Schema["EventView"][]>("incidents/" + i.id + "/timeline"),
      r ? api<Schema["Evidence"][]>(root + "/evidence") : [],
      r ? api<Schema["StepView"][]>(root + "/agents") : [],
      r ? api<Schema["Point"][]>(root + "/metrics") : [],
    ])
      .then(([t, f, s, h]) => {
        if (keep) {
          setHistory(h);
          setFacts(f);
          setTimeline(t);
          setSteps(s);
          fail("");
        }
      })
      .catch((e) => {
        if (keep) fail(message(e));
      });
    return () => {
      keep = false;
    };
  }, [i.id, r?.id, updated]);
  const report = r?.report;
  const analyst = steps.find((s) => s.agent_type === "RCA");
  const first = history[0],
    last = history.at(-1);
  const [pending, setPending] = useState<number[]>();
  const done = pending ?? report?.completed_steps ?? [];
  const number = runs.length - runs.findIndex((x) => x.id === r?.id);
  const stamp = (at: number) =>
    new Date(at * 1000).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  const duration = r?.completed_at
    ? decimal(r.completed_at - r.created_at) + (russian ? " с" : " s")
    : null;
  const text = (ru: string, en: string) => (russian ? ru : en);
  const source = (model: string) =>
    model === "rules (fallback)"
      ? t("Model unavailable or invalid output. Rules used.")
      : model === "rules"
        ? text(
            "Анализ по встроенным правилам без модели.",
            "Built-in rules without a model.",
          )
        : text("Вывод локальной модели ", "Local model output from ") + model;
  function humanEvent(message: string) {
    const match = /^(Completed|Reopened) step (\d+) of (\S+) by (.+)$/.exec(
      message,
    );
    if (!match) return event(message);
    const run = runs.findIndex((x) => x.id === match[3]);
    const verb =
      match[1] === "Completed"
        ? text("Выполнен шаг ", "Completed step ")
        : text("Возвращён в работу шаг ", "Reopened step ");
    return (
      verb +
      match[2] +
      " · " +
      t("Run") +
      " " +
      (run >= 0 ? runs.length - run : "—") +
      " · " +
      match[4]
    );
  }
  return (
    <>
      {failure && <p role="alert">{t(failure)}</p>}
      <div className="columns investigation">
        <div className="stack">
          <section className="panel copy analysis">
            <div className="spread analysis-head">
              <h2>{t("Root cause analysis")}</h2>
              {r && (
                <div className="run-picker">
                  {runs.length > 1 ? (
                    <select
                      aria-label={t("Investigation history")}
                      value={r.id}
                      onChange={(e) => {
                        location.hash =
                          "Incidents/" + i.id + "/" + e.target.value;
                      }}
                    >
                      {runs.map((run, j) => (
                        <option key={run.id} value={run.id}>
                          {t("Run")} {runs.length - j} · {date(run.created_at)}{" "}
                          · {t(run.status)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <small>
                      {t("Run")} {number} · {date(r.created_at)}
                    </small>
                  )}
                </div>
              )}
            </div>
            {report && r ? (
              <>
                <div className="hypothesis">
                  <div>
                    <h3>
                      {analyst && !analyst.model.startsWith("rules")
                        ? t("Model hypothesis")
                        : t("Working hypothesis")}
                    </h3>
                    <p>{t(report.summary)}</p>
                  </div>
                  <div className="confidence">
                    <strong>{Math.round(report.confidence * 100)}%</strong>
                    <small>{text("Уверенность", "Confidence")}</small>
                  </div>
                </div>
                {analyst && (
                  <div className="basis">
                    {text("Источники вывода", "Evidence sources")} ·
                    <span title={source(analyst.model)}>
                      {t(analyst.model)}
                    </span>
                    {Array.from(
                      new Set(
                        facts
                          .filter((f) =>
                            analyst.output.evidence_ids.includes(f.id),
                          )
                          .map((f) => f.source_type),
                      ),
                    ).map((k) => (
                      <a
                        key={k}
                        href={"#source-" + k}
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById("source-" + k)?.focus();
                        }}
                      >
                        {t(k)}
                      </a>
                    ))}
                  </div>
                )}
                {first && last && (
                  <div className="comparison">
                    <div className="spread">
                      <strong>
                        {text("Измерения запуска", "Run samples")}
                      </strong>
                      <small>
                        {date(first.at)}
                        {first !== last && " → " + date(last.at)}
                      </small>
                    </div>
                    <div className="changes">
                      {(["cpu", "ram", "disk"] as const).map((k) => (
                        <div key={k}>
                          <small>
                            {t(
                              k === "ram"
                                ? "RAM"
                                : k === "disk"
                                  ? "Disk"
                                  : "CPU",
                            )}
                          </small>
                          <div>
                            {first !== last && (
                              <>
                                <span>{decimal(first[k])}%</span>
                                <ArrowRight size={13} />
                              </>
                            )}
                            <strong
                              className={last[k] >= limit[k] ? "hot" : ""}
                            >
                              {decimal(last[k])}%
                            </strong>
                          </div>
                        </div>
                      ))}
                    </div>
                    <details className="history">
                      <summary>
                        {text("Метрики за период", "Period metrics")}
                        <ChevronDown size={14} />
                      </summary>
                      <Chart
                        host={{
                          history,
                          hostname:
                            text("Снимок запуска ", "Run snapshot ") + number,
                        }}
                        incidentAt={i.created_at}
                      />
                    </details>
                  </div>
                )}
                <div className="caution">
                  <TriangleAlert size={16} />
                  <span>
                    {report.summary.startsWith(
                      "Rising RAM, container restarts and OOM logs",
                    ) &&
                      text(
                        "Оценка до 90% учитывает рост потребления памяти более чем на 10 п. п., записи OOM и перезапуски контейнеров. ",
                        "The 90% ceiling reflects a memory increase over 10 percentage points, OOM logs and container restarts. ",
                      )}
                    {t(
                      "Confidence is an estimate. Verify it against the evidence.",
                    )}
                  </span>
                </div>
                <details className="alternative">
                  <summary>
                    <ChevronDown size={14} aria-hidden="true" />
                    {t("Alternative explanation")}
                  </summary>
                  <p>{t(report.alternative)}</p>
                </details>
              </>
            ) : (
              <p role="status">
                {r?.status === "failed"
                  ? t("Investigation failed. Run it again.")
                  : r
                    ? t("Investigating") + " · " + t(r.current_stage)
                    : t("Start an investigation to collect evidence.")}
              </p>
            )}
          </section>
          {r && report && (
            <section className="panel copy plan">
              <div className="spread">
                <h2>{t("Recommended plan")}</h2>
                <span className="plan-count" aria-live="polite">
                  <span className="plan-track" aria-hidden="true">
                    <span
                      style={{
                        transform:
                          "scaleX(" +
                          done.length / (report.steps.length || 1) +
                          ")",
                      }}
                    />
                  </span>
                  {done.length} / {report.steps.length}
                </span>
              </div>
              <div className="plan-list">
                {report.steps.map((step, index) => (
                  <label key={index} className="step">
                    <input
                      type="checkbox"
                      disabled={busy || i.status === "resolved"}
                      checked={done.includes(index)}
                      onChange={async (e) => {
                        const checked = e.target.checked;
                        setPending(
                          checked
                            ? [...done, index]
                            : done.filter((n) => n !== index),
                        );
                        try {
                          await action(
                            "recommendations/" + r.id + "/steps/" + index,
                            { done: checked },
                            "PUT",
                          );
                        } finally {
                          setPending(undefined);
                        }
                      }}
                    />
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 17 17"
                      aria-hidden="true"
                    >
                      <rect
                        width="17"
                        height="17"
                        rx="5"
                        fill="var(--success)"
                      />
                      <path
                        d="M4 8.6 7.1 11.6 13 5.4"
                        pathLength="1"
                        fill="none"
                        stroke="var(--bg)"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{t(step)}</span>
                  </label>
                ))}
              </div>
              <div className="safeguards">
                <div>
                  <h3>
                    <TriangleAlert size={15} />
                    {t("Risk")}
                  </h3>
                  <p>{t(report.risk)}</p>
                </div>
                <div>
                  <h3>
                    <Undo2 size={15} />
                    {t("Rollback")}
                  </h3>
                  <p>{t(report.rollback)}</p>
                </div>
              </div>
              {r.approved_at ? (
                <p className="approved">
                  <Check size={17} />
                  {t("Plan approved ·")} {date(r.approved_at)}
                </p>
              ) : (
                <div className="plan-footer">
                  <small>
                    {t("Approval records your review. No commands will run.")}
                  </small>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      action("recommendations/" + r.id + "/approve")
                    }
                  >
                    {t("Approve plan")}
                  </button>
                </div>
              )}
            </section>
          )}
          {facts.length > 0 && (
            <section className="panel copy evidence">
              <h2>{t("Evidence")}</h2>
              {Array.from(new Set(facts.map((f) => f.source_type))).map(
                (kind) => {
                  const rows = facts.filter((f) => f.source_type === kind);
                  const Icon =
                    kind === "metrics"
                      ? Activity
                      : kind === "docker"
                        ? Box
                        : kind === "log"
                          ? Terminal
                          : CircleDot;
                  const sameTime = rows.every(
                    (f) => f.observed_at === rows[0].observed_at,
                  );
                  return (
                    <section
                      className="fact-group"
                      key={kind}
                      id={"source-" + kind}
                      tabIndex={-1}
                    >
                      <div className="fact-heading">
                        <h3>
                          <Icon size={15} aria-hidden="true" />
                          {t(kind)}
                        </h3>
                        {sameTime && (
                          <small>{stamp(rows[0].observed_at)}</small>
                        )}
                      </div>
                      <div className="fact-rows">
                        {rows.map((f) => {
                          const container =
                            kind === "docker" &&
                            /^(.+) · (\w+) · (\d+) restarts$/.exec(
                              f.description,
                            );
                          const point =
                            kind === "metrics"
                              ? history.find((p) => p.at === f.observed_at)
                              : undefined;
                          return (
                            <div key={f.id} className="fact-row">
                              <div>
                                {!sameTime && (
                                  <small>{stamp(f.observed_at)}</small>
                                )}
                                {point ? (
                                  <div className="fact-values">
                                    {(["cpu", "ram", "disk"] as const).map(
                                      (k) => (
                                        <span key={k}>
                                          {t(
                                            k === "ram"
                                              ? "RAM"
                                              : k === "cpu"
                                                ? "CPU"
                                                : "Disk",
                                          )}{" "}
                                          <strong
                                            className={
                                              point[k] >= limit[k] ? "hot" : ""
                                            }
                                          >
                                            {decimal(point[k])}%
                                          </strong>
                                        </span>
                                      ),
                                    )}
                                  </div>
                                ) : container ? (
                                  <div className="fact-container">
                                    <strong>{container[1]}</strong>
                                    <span
                                      className={
                                        ["exited", "dead"].includes(
                                          container[2],
                                        )
                                          ? "error"
                                          : undefined
                                      }
                                    >
                                      {t(container[2])}
                                    </span>
                                    <span>
                                      {text("Перезапуски", "Restarts")} ·{" "}
                                      {container[3]}
                                    </span>
                                  </div>
                                ) : kind === "log" ? (
                                  <code>{f.description}</code>
                                ) : (
                                  evidence(f, i)
                                )}
                              </div>
                              <small className="fact-id">{f.id}</small>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                },
              )}
            </section>
          )}
        </div>
        <div className="stack investigation-side">
          {r && (
            <section className="panel copy agents">
              <div className="spread">
                <h2>{t("Agent activity")}</h2>
                <small>{duration}</small>
              </div>
              {steps.map((s) => {
                const warning =
                  s.model === "rules (fallback)" ||
                  !s.output.evidence_ids.length;
                const Icon = warning ? TriangleAlert : CircleCheck;
                return (
                  <details key={s.id}>
                    <summary>
                      <span className="agent-title">
                        <Icon
                          size={16}
                          className={warning ? "warn" : "ok"}
                          aria-label={
                            warning
                              ? text("Предупреждение", "Warning")
                              : t("completed")
                          }
                        />
                        {t(s.agent_type)}
                        <small
                          title={
                            source(s.model) +
                            " · " +
                            s.duration_ms +
                            " " +
                            t("ms")
                          }
                        >
                          {t(s.model)}
                        </small>
                        <ChevronDown size={14} />
                      </span>
                      <span className="finding">
                        {finding(s.output.description)}
                      </span>
                    </summary>
                    <small>
                      {source(s.model)} · {s.duration_ms} {t("ms")}
                    </small>
                    {russian &&
                      !s.model.startsWith("rules") &&
                      finding(s.output.description) ===
                        s.output.description && (
                        <small>{t("Original output")}</small>
                      )}
                    <p>{finding(s.output.description)}</p>
                    {s.output.limitations
                      .filter(
                        (l) =>
                          l !== source(s.model) && t(l) !== source(s.model),
                      )
                      .map((l, j) => (
                        <p key={j}>{finding(l)}</p>
                      ))}
                    <small>
                      {s.output.evidence_ids.join(", ")}
                      {s.token_usage.input !== undefined &&
                        (russian ? " · токенов: " : " · ") +
                          (s.token_usage.input + s.token_usage.output) +
                          (russian ? "" : " tokens")}
                    </small>
                  </details>
                );
              })}
              {r.status === "failed" && (
                <div className="row hot">
                  <CircleX size={16} />
                  {t(r.current_stage)} · {t("failed")}
                </div>
              )}
              {["queued", "running"].includes(r.status) && (
                <p role="status">
                  {t(r.status)} · {t(r.current_stage)}
                </p>
              )}
            </section>
          )}
          <section className="panel copy timeline">
            <h2>{t("Timeline")}</h2>
            {timeline
              .slice()
              .reverse()
              .map((entry) => {
                const kind = entry.message.startsWith("Investigation")
                  ? "run"
                  : entry.message.startsWith("Detected")
                    ? "trigger"
                    : "human";
                return (
                  <div className={"item " + kind} key={entry.id}>
                    <small>{stamp(entry.created_at)}</small>
                    <div>{humanEvent(entry.message)}</div>
                  </div>
                );
              })}
          </section>
        </div>
      </div>
    </>
  );
}
