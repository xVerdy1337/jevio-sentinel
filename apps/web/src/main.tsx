import { useState, useEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Box,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  PanelLeftClose,
  PanelLeftOpen,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ScanSearch,
  Server,
  Settings,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  message,
  health,
  type Data,
  type Incident,
  type Run,
  type Host,
  type Schema,
} from "./core";
import { LanguageProvider, LanguageSwitch, useI18n } from "./i18n";
import { Chart, Overview } from "./metrics";
import "@fontsource-variable/inter/index.css";
import "./style.css";

const sections = {
  Overview: LayoutDashboard,
  Infrastructure: Server,
  Containers: Box,
  Incidents: TriangleAlert,
  Investigations: ScanSearch,
  Runbooks: BookOpen,
  Settings,
};
const go = (page: string) => {
  location.hash = page;
};
const active = (i: Incident) => i.status !== "resolved";
const brand = (
  <div className="brand">
    <svg viewBox="0 0 36 38" width="34" aria-hidden="true">
      <path
        fill="var(--accent)"
        d="M18 1 34 8v11L18 37 2 19V8l7 3v6l9 10 9-10v-5l-9-4-5 2-8-4z"
      />
      <path fill="var(--text)" d="m12 14 6-3 6 3v2l-6 7-6-7z" />
    </svg>
    Jevio <span>Sentinel</span>
  </div>
);
function Badge({ value }: { value: string }) {
  const { t } = useI18n();
  return <span className={"badge " + value.toLowerCase()}>{t(value)}</span>;
}
function Login({
  submit,
  busy,
  error,
}: {
  submit: (values: FormData) => void;
  busy: boolean;
  error: string;
}) {
  const { t } = useI18n();
  return (
    <main className="login">
      <LanguageSwitch />
      <div className="poster">
        {brand}
        <div>
          <h1>
            {t("Your infrastructure.")}
            <br />
            <em>{t("Understood.")}</em>
          </h1>
          <p>
            {t(
              "Monitor hosts, investigate incidents and review evidence in one workspace.",
            )}
          </p>
        </div>
        <svg
          viewBox="0 0 800 460"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 55 }, (_, i) => (
            <path
              key={i}
              d={`M-20 ${230 + i * 5} C 250 ${-190 + i * 9} 420 ${560 - i * 2} 840 ${30 + i * 6}`}
              stroke={i % 7 ? "var(--accent)" : "var(--series-memory)"}
              strokeWidth={i % 7 ? 1 : 2}
              opacity={0.65 - i * 0.01}
              fill="none"
            />
          ))}
        </svg>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        {brand}
        <h1>{t("Sign in")}</h1>
        <p>{t("Access your Sentinel workspace.")}</p>
        <label>
          {t("Username")}
          <input
            name="username"
            required
            autoComplete="username"
            defaultValue="admin"
          />
        </label>
        <label>
          {t("Password")}
          <input
            type="password"
            required
            autoComplete="current-password"
            name="password"
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {t("Sign in")} <ArrowRight size={17} />
        </button>
        <small>
          {t("Use the administrator password set during installation.")}
        </small>
      </form>
    </main>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    d.showModal();
    return () => {
      d.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title">
      <div className="spread">
        <h2 id="dialog-title">{t(title)}</h2>
        <button aria-label={t("Close")} onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Secret({ value }: { value: string }) {
  const { t } = useI18n();
  const [msg, set] = useState("Copy");
  return (
    <>
      <code>{value}</code>
      <button
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => set("Copied"),
            () => set("Select and copy the text above"),
          )
        }
      >
        <Copy size={15} />
        {t(msg)}
      </button>
    </>
  );
}
type Action = (
  path: string,
  payload?: unknown,
  method?: string,
) => Promise<boolean>;
function Investigate({
  r,
  i,
  action,
  busy,
}: {
  r?: Run;
  i: Incident;
  action: Action;
  busy: boolean;
}) {
  const { t, date, russian, evidence, event, finding } = useI18n();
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
    ])
      .then(([t, f, s]) => {
        if (keep) {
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
  }, [i.id, i.status, r?.id, r?.status, r?.current_stage, r?.approved_at]);
  const report = r?.report;
  const analyst = steps.find((s) => s.agent_type === "RCA");
  return (
    <>
      {failure && <p role="alert">{t(failure)}</p>}
      <div className="columns">
        <div className="stack">
          {report ? (
            <>
              <section className="panel copy analysis">
                <div className="spread">
                  <h2>
                    <ScanSearch size={19} />
                    {t("Root cause analysis")}
                  </h2>
                  <Badge
                    value={
                      russian
                        ? "Уверенность " +
                          Math.round(report.confidence * 100) +
                          "%"
                        : Math.round(report.confidence * 100) + "% confidence"
                    }
                  />
                </div>
                <h3>
                  {analyst && !analyst.model.startsWith("rules")
                    ? t("Model hypothesis") + " · " + analyst.model
                    : t("Working hypothesis")}
                </h3>
                <p>{t(report.summary)}</p>
                {facts
                  .filter((f) => f.source_type === "metrics")
                  .map((f) => (
                    <small key={f.id}>
                      {date(f.observed_at)} · {evidence(f, i)}
                    </small>
                  ))}
                <small>
                  {t(
                    "Confidence is an estimate. Verify it against the evidence.",
                  )}
                </small>
                <h3>{t("Alternative explanation")}</h3>
                <p>{t(report.alternative)}</p>
              </section>
              <section className="panel copy">
                <h2>
                  <ShieldCheck size={19} />
                  {t("Recommended plan")}
                </h2>
                <ol>
                  {report.steps.map((s) => (
                    <li key={s}>{t(s)}</li>
                  ))}
                </ol>
                <h3>{t("Risk")}</h3>
                <p>{t(report.risk)}</p>
                <h3>{t("Rollback")}</h3>
                <p>{t(report.rollback)}</p>
                {r?.approved_at ? (
                  <p className="accent">
                    <Check />
                    {t("Plan approved ·")} {date(r.approved_at)}
                  </p>
                ) : (
                  <>
                    <p>
                      {t("Approval records your review. No commands will run.")}
                    </p>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        action("recommendations/" + r?.id + "/approve")
                      }
                    >
                      {t("Approve plan")}
                    </button>
                  </>
                )}
              </section>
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
          <section className="panel copy">
            <h2>{t("Evidence")}</h2>
            {facts.map((f) => (
              <div className="item" key={f.id}>
                <small>
                  {f.id} · {t(f.source_type)} · {date(f.observed_at)}
                </small>
                <div>{evidence(f, i)}</div>
              </div>
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel copy">
            <h2>{t("Agent activity")}</h2>
            {steps.map((s) => (
              <details key={s.id}>
                <summary>
                  {t(s.agent_type)}{" "}
                  <small>
                    {t(s.model)} · {s.duration_ms} {t("ms")}
                  </small>
                </summary>
                {russian &&
                  !s.model.startsWith("rules") &&
                  finding(s.output.description) === s.output.description && (
                    <small>{t("Original output")}</small>
                  )}
                <p>{finding(s.output.description)}</p>
                {s.output.limitations.map((l, j) => (
                  <p key={j}>{finding(l)}</p>
                ))}
                <small>
                  {s.output.evidence_ids.join(", ")}{" "}
                  {s.token_usage.input !== undefined &&
                    (russian ? " · токенов — " : " · ") +
                      (s.token_usage.input + s.token_usage.output) +
                      (russian ? "" : " tokens")}
                </small>
              </details>
            ))}
          </section>
          <section className="panel copy timeline">
            <h2>
              <Clock3 size={17} />
              {t("Timeline")}
            </h2>
            {timeline.map((t) => (
              <div className="item" key={t.id}>
                <small>{date(t.created_at)}</small>
                <div>{event(t.message)}</div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
function IncidentList({
  data,
  overview = false,
}: {
  data: Data;
  overview?: boolean;
}) {
  const { t, date, titleOf } = useI18n();
  const [filter, set] = useState("All");
  const incidents = data.incidents
    .filter((i) =>
      overview ? active(i) : filter === "All" || filter === i.status,
    )
    .slice(0, overview ? 5 : undefined);
  return (
    <section className="panel list">
      <div className="spread heading">
        <h2>{t(overview ? "Active incidents" : "Incident history")}</h2>
        {overview ? (
          <button className="link" onClick={() => go("Incidents")}>
            {t("View all")}
            <ArrowRight size={15} />
          </button>
        ) : (
          <select
            aria-label={t("Filter by status")}
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {["All", "open", "acknowledged", "resolved"].map((s) => (
              <option key={s} value={s}>
                {t(s)}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="table header">
        <span>{t("Severity")}</span>
        <span>{t("Incident")}</span>
        <span>{t("Host")}</span>
        <span>{t("Status")}</span>
        <span>{t("Detected")}</span>
      </div>
      {incidents.map((i) => (
        <button
          className="table"
          key={i.id}
          onClick={() => go("Incidents/" + i.id)}
        >
          <Badge value={i.severity} />
          <strong>{titleOf(i)}</strong>
          <span>{label(data, i.agent_id, t)}</span>
          <Badge value={i.status} />
          <span>{date(i.created_at)}</span>
          <ChevronRight size={15} />
        </button>
      ))}
      {!incidents.length && (
        <p className="empty">
          {t(
            overview ? "No active incidents." : "No incidents match this view.",
          )}
        </p>
      )}
    </section>
  );
}
function label(data: Data, id: string, t: (s: string) => string) {
  const a = data.agents.find((a) => a.id === id);
  return a ? a.hostname + (a.demo ? " · " + t("Demo") : "") : t("Removed host");
}
function Containers({ agents }: { agents: Host[] }) {
  const { t, russian } = useI18n();
  const cs = agents.flatMap((a) =>
    a.containers.map((c) => (
      <div key={a.id + c.name} className="line">
        <div>
          <strong>{c.name}</strong>
          <small>
            {c.image} · {a.hostname}
            {a.demo ? " · " + t("Demo") : ""}
          </small>
        </div>
        <span>
          {russian ? "Перезапусков — " + c.restarts : c.restarts + " restarts"}
        </span>
        <Badge value={c.state} />
      </div>
    )),
  );
  return (
    <section className="panel list">
      {cs.length ? (
        cs
      ) : (
        <p className="empty">
          {t(
            "No containers reported. Configure the agent’s read-only Docker proxy.",
          )}
        </p>
      )}
    </section>
  );
}
function App() {
  const { t, russian, date, titleOf, decimal, locale } = useI18n();
  const [data, setData] = useState<Data | null>();
  const [route, routeTo] = useState(location.hash.slice(1) || "Overview");
  const [page, key, runId] = route.split("/");
  const [modal, show] = useState("");
  const [secret, setSecret] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [nav, open] = useState(false);
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width: 1030px)").matches,
  );
  useEffect(() => {
    const screen = matchMedia("(max-width: 1030px)");
    const sync = () => {
      setMobile(screen.matches);
      open(false);
    };
    screen.addEventListener("change", sync);
    return () => screen.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    // Keyboard navigation should never wait for a pointer transition.
    const keyboard = () => {
      document.documentElement.setAttribute("data-keyboard", "");
      document.addEventListener("pointermove", pointer, { once: true });
    };
    const pointer = () =>
      document.documentElement.removeAttribute("data-keyboard");
    document.addEventListener("keydown", keyboard, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", keyboard, true);
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("pointermove", pointer);
    };
  }, []);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!nav) return;
    sidebar.current?.querySelector("a")?.focus({ preventScroll: true });
    const dismiss = (e: Event) => {
      const target = e.target as Node;
      if (
        !sidebar.current?.contains(target) &&
        !menuButton.current?.contains(target)
      )
        open(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [nav]);
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem("sentinel.compact") === "true";
    } catch {
      return false;
    }
  });
  const content = useRef<HTMLDivElement>(null);
  const resizeMotion = useRef<Animation[]>([]);
  function toggleSidebar(pointer: boolean) {
    const panel = content.current!;
    const rail = sidebar.current!;
    const animate =
      pointer && matchMedia("(prefers-reduced-motion: no-preference)").matches;
    // Read every moving element before cancelling an unfinished reversal.
    const items = animate
      ? [panel, ...rail.querySelectorAll<HTMLElement>("nav a, .user button")]
      : [];
    const before = items.map((item) => item.getBoundingClientRect());
    resizeMotion.current.forEach((animation) => animation.cancel());
    resizeMotion.current = [];
    flushSync(() => setCompact(!compact));
    if (animate) {
      const after = items.map((item) => item.getBoundingClientRect());
      const timing = {
        duration: 250,
        easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      };
      // Anchor the right edge without reflowing the charts on each frame.
      resizeMotion.current = items.map((item, i) => {
        const dx = before[i].left - after[i].left;
        const dy = before[i].top - after[i].top;
        const scale = item === panel ? before[i].width / after[i].width : 1;
        return item.animate(
          [
            { transform: `translate(${dx}px,${dy}px) scaleX(${scale})` },
            { transform: "none" },
          ],
          timing,
        );
      });
      if (compact) {
        resizeMotion.current.push(
          rail.animate(
            [
              {
                clipPath: `inset(0 ${Math.max(0, after[0].left - before[0].left)}px 0 0)`,
              },
              { clipPath: "inset(0)" },
            ],
            timing,
          ),
        );
      }
    }
    try {
      localStorage.setItem("sentinel.compact", String(!compact));
    } catch {
      /* Session only */
    }
  }
  const [refreshing, setRefreshing] = useState(false);
  const [turns, setTurns] = useState(0);
  const [auto, refresh] = useState(true);
  const [last, stamp] = useState(0);
  const gen = useRef(0);
  function close() {
    show("");
    setSecret("");
    fail("");
  }
  async function load() {
    const n = ++gen.current;
    try {
      const d = await api<Data>("dashboard");
      if (n === gen.current) {
        setData(d);
        stamp(Date.now());
      }
    } catch (e) {
      if (n !== gen.current) return;
      if (e instanceof ApiError && e.status === 401) {
        setData(null);
        close();
      } else {
        fail(message(e));
        setData((d) => d ?? null);
      }
    }
  }
  useEffect(() => {
    const change = () => {
      routeTo(location.hash.slice(1) || "Overview");
      open(false);
      close();
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    void load();
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!data || !auto || busy || modal) return;
    const id = setInterval(
      load,
      data.investigations.some((r) => ["queued", "running"].includes(r.status))
        ? 2000
        : 15000,
    );
    return () => clearInterval(id);
  }, [data, auto, busy, modal]);
  async function action(path: string, payload: unknown = {}, method = "POST") {
    if (busy) return false;
    lock(true);
    fail("");
    try {
      const res = await api<{
        credential?: string;
        enrollment_token?: string;
        id?: string;
      }>(path, payload, method);
      if (res.credential || res.enrollment_token)
        setSecret(res.credential ?? res.enrollment_token!);
      else close();
      if (path === "auth/logout") {
        ++gen.current;
        setData(null);
        go("Overview");
        return true;
      }
      await load();
      if (path === "incidents") go("Incidents/" + res.id);
      if (path.endsWith("/investigations"))
        go("Incidents/" + key + "/" + res.id);
      return true;
    } catch (e) {
      fail(message(e));
      return false;
    } finally {
      lock(false);
    }
  }
  if (data === undefined)
    return (
      <main className="empty" role="status">
        {t("Connecting to Sentinel…")}
      </main>
    );
  if (!data)
    return (
      <Login
        busy={busy}
        error={error}
        submit={(f) => action("auth/login", Object.fromEntries(f))}
      />
    );
  const live = data.incidents.filter(active);
  const host = data.agents.find((h) => h.id === key);
  const incident = data.incidents.find((i) => i.id === key);
  const runs = data.investigations.filter((r) => r.incident_id === key);
  const run = runs.find((r) => r.id === runId) ?? runs[0];
  const demo = data.agents.some((a) => a.demo);
  const addHost = (
    <button className="primary" onClick={() => show("Add host")}>
      <Plus size={17} />
      {t("Add host")}
    </button>
  );
  const demoButton = !demo && (
    <button disabled={busy} onClick={() => action("demo")}>
      <FlaskConical size={16} />
      {t("Load demo")}
    </button>
  );
  const errorLine = error && (
    <p role="alert" className="error">
      {t(error)}
    </p>
  );
  return (
    <div className={compact ? "shell compact" : "shell"}>
      <aside
        ref={sidebar}
        inert={mobile && !nav}
        onKeyDown={(e) => {
          if (nav && e.key === "Escape") {
            open(false);
            menuButton.current?.focus();
          }
        }}
        id="sidebar"
        className={nav ? "expanded" : ""}
      >
        {brand}
        <nav aria-label={t("Workspace")}>
          {Object.entries(sections).map(([title, Icon], idx) => (
            <div key={title}>
              {[0, 3, 6].includes(idx) && (
                <div className="caption">
                  {t(idx === 0 ? "Monitor" : idx === 3 ? "Respond" : "System")}
                </div>
              )}
              <a
                href={"#" + title}
                onClick={() => {
                  if (nav) {
                    open(false);
                    menuButton.current?.focus();
                  }
                }}
                aria-current={title === page ? "page" : undefined}
              >
                <Icon size={18} />
                <span className="nav-label">{t(title)}</span>
                {title === "Incidents" && live.length > 0 && (
                  <span className="count">{live.length}</span>
                )}
              </a>
            </div>
          ))}
        </nav>
        <div className="user">
          <span className="avatar">A</span>
          <div>
            <strong>{data.username}</strong>
            <small>{t("Administrator")}</small>
          </div>
          <button
            title={t("Sign out")}
            aria-label={t("Sign out")}
            onClick={() => action("auth/logout")}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="main" ref={content}>
        <header className="spread">
          <div className="row">
            <button
              ref={menuButton}
              className="mobile"
              aria-controls="sidebar"
              onClick={() => open(!nav)}
              aria-label={t("Toggle navigation")}
              aria-expanded={nav}
            >
              <Menu size={20} />
            </button>
            <button
              className="collapse"
              aria-controls="sidebar"
              aria-expanded={!compact}
              aria-label={t(compact ? "Expand sidebar" : "Collapse sidebar")}
              title={t(compact ? "Expand sidebar" : "Collapse sidebar")}
              onClick={(e) => toggleSidebar(e.detail > 0)}
            >
              <PanelLeftClose size={18} />
              <PanelLeftOpen size={18} />
            </button>
            <span>{data.workspace}</span>
            <ChevronRight size={14} />
            <a href={"#" + page}>{t(page)}</a>
            {demo && (
              <span className="demo" title={t("Demo data")}>
                <FlaskConical size={13} />
                {t("Demo")}
              </span>
            )}
          </div>
          <div className="row tools">
            <button
              className="refresh"
              aria-label={t("Refresh data")}
              title={
                t("Refresh data") +
                " · " +
                t("Updated") +
                " " +
                new Date(last).toLocaleTimeString(locale)
              }
              aria-busy={refreshing}
              disabled={refreshing}
              onClick={async () => {
                fail("");
                setRefreshing(true);
                setTurns((n) => n + 1);
                try {
                  await load();
                } finally {
                  setRefreshing(false);
                }
              }}
            >
              <span>
                {refreshing
                  ? t("Refreshing…")
                  : t("Updated") +
                    " " +
                    new Date(last).toLocaleTimeString(locale)}
              </span>
              <RefreshCw
                size={16}
                style={
                  { "--rotation": turns * 360 + "deg" } as React.CSSProperties
                }
              />
            </button>
            <LanguageSwitch />
          </div>
        </header>
        <main>
          {!modal && errorLine}
          <div className="spread title">
            <div>
              <h1>{titleOf(incident) ?? host?.hostname ?? t(page)}</h1>
              {incident && (
                <div className="row">
                  <Badge value={incident.severity} />
                  <Badge value={incident.status} />
                  {label(data, incident.agent_id, t)}
                </div>
              )}
              {host && (
                <p>
                  {host.platform} · {host.architecture} {t("· Agent")}{" "}
                  {host.agent_version} {t("· Last seen")}{" "}
                  {date(host.last_heartbeat_at)}
                </p>
              )}
            </div>
            <div className="row">
              {page === "Overview" && demoButton}
              {["Overview", "Infrastructure"].includes(page) &&
                !host &&
                addHost}
              {page === "Incidents" &&
                !incident &&
                (data.agents.length ? (
                  <button
                    className="primary"
                    onClick={() => show("New incident")}
                  >
                    <Plus size={16} />
                    {t("New incident")}
                  </button>
                ) : (
                  addHost
                ))}
              {host && !host.demo && (
                <>
                  <button onClick={() => show("Rotate credential")}>
                    {t("Rotate credential")}
                  </button>
                  <button
                    className="danger"
                    onClick={() => show("Remove host")}
                  >
                    {t("Remove host")}
                  </button>
                </>
              )}
              {incident && (
                <>
                  {incident.status === "open" && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        action("incidents/" + key + "/acknowledge")
                      }
                    >
                      {t("Acknowledge")}
                    </button>
                  )}
                  {active(incident) && (
                    <button
                      disabled={busy}
                      onClick={() => show("Resolve incident")}
                    >
                      {t("Resolve")}
                    </button>
                  )}
                  <button
                    disabled={
                      busy ||
                      runs.some((r) =>
                        ["queued", "running"].includes(r.status),
                      ) ||
                      !data.agents.some((a) => a.id === incident.agent_id)
                    }
                    onClick={() =>
                      action("incidents/" + key + "/investigations")
                    }
                  >
                    <ScanSearch size={16} />
                    {t("Run investigation")}
                  </button>
                </>
              )}
              {page === "Runbooks" && (
                <button className="primary" onClick={() => show("New runbook")}>
                  <Plus size={16} />
                  {t("New runbook")}
                </button>
              )}
            </div>
          </div>
          {page === "Overview" && (
            <>
              <Overview data={data} go={go} />
              {data.agents.length > 0 && <IncidentList data={data} overview />}
            </>
          )}
          {page === "Infrastructure" &&
            (host ? (
              <>
                <Chart host={host} />
                <section className="panel copy">
                  <h2>{t("Network counters")}</h2>
                  <p>
                    {t("Received")}{" "}
                    {host.history.at(-1)?.rx_bytes.toLocaleString(locale) ??
                      "—"}{" "}
                    {t("bytes · Sent")}{" "}
                    {host.history.at(-1)?.tx_bytes.toLocaleString(locale) ??
                      "—"}{" "}
                    {t("bytes")}
                  </p>
                  <h2>{t("Latest logs")}</h2>
                  {host.logs.length ? (
                    host.logs.map((l, i) => <code key={i}>{l}</code>)
                  ) : (
                    <p>{t("No log lines in the latest sample.")}</p>
                  )}
                </section>
                <Containers agents={[host]} />
              </>
            ) : (
              <section className="panel list">
                {data.agents.map((a) => (
                  <button
                    className="line"
                    key={a.id}
                    onClick={() => go("Infrastructure/" + a.id)}
                  >
                    <Server size={19} />
                    <div>
                      <strong>{label(data, a.id, t)}</strong>
                      <small>
                        {a.platform} · {a.architecture}
                      </small>
                    </div>
                    <span>CPU {decimal(a.history.at(-1)?.cpu)}%</span>
                    <span>
                      {t("RAM")} {decimal(a.history.at(-1)?.ram)}%
                    </span>
                    <Badge value={health(a, live)} />
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!data.agents.length && (
                  <p className="empty">{t("Add a host to begin.")}</p>
                )}
              </section>
            ))}
          {page === "Containers" && <Containers agents={data.agents} />}
          {page === "Incidents" &&
            (incident ? (
              <>
                {runs.length > 1 && (
                  <select
                    aria-label={t("Investigation history")}
                    value={run?.id}
                    onChange={(e) =>
                      go("Incidents/" + key + "/" + e.target.value)
                    }
                  >
                    {runs.map((r, j) => (
                      <option key={r.id} value={r.id}>
                        {t("Run")} {runs.length - j} · {date(r.created_at)} ·{" "}
                        {t(r.status)}
                      </option>
                    ))}
                  </select>
                )}
                <Investigate
                  key={run?.id}
                  r={run}
                  i={incident}
                  action={action}
                  busy={busy}
                />
              </>
            ) : (
              <IncidentList data={data} />
            ))}
          {page === "Investigations" && (
            <section className="panel list">
              {data.investigations.map((r) => (
                <button
                  className="line"
                  key={r.id}
                  onClick={() => go("Incidents/" + r.incident_id + "/" + r.id)}
                >
                  <ScanSearch size={18} />
                  <div>
                    <strong>
                      {titleOf(
                        data.incidents.find((i) => i.id === r.incident_id),
                      )}
                    </strong>
                    <small>{date(r.created_at)}</small>
                  </div>
                  <span>{t(r.current_stage)}</span>
                  <Badge value={r.status} />
                  <ChevronRight size={15} />
                </button>
              ))}
              {!data.investigations.length && (
                <p className="empty">
                  {t("Open an incident to start an investigation.")}
                </p>
              )}
            </section>
          )}
          {page === "Runbooks" && (
            <section className="panel copy">
              {data.runbooks.map((b) => (
                <details key={b.id}>
                  <summary>
                    {b.kind === "custom" ? b.title : t(b.title)}
                  </summary>
                  <ol>
                    {b.steps.map((s, j) => (
                      <li key={j}>{b.kind === "custom" ? s : t(s)}</li>
                    ))}
                  </ol>
                </details>
              ))}
            </section>
          )}
          {page === "Settings" && (
            <section className="panel copy">
              <h2>
                <Activity size={18} />
                {t("Workspace")}
              </h2>
              <p>
                {t("Analysis provider ·")} {t(data.model)}
              </p>
              <p>{t("Approval only. Remote execution is disabled.")}</p>
              <label className="row">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={(e) => refresh(e.target.checked)}
                />
                {t("Refresh data automatically")}
              </label>
              {demoButton}
              <button onClick={() => action("auth/logout")}>
                {t("Sign out")}
              </button>
            </section>
          )}
          {!(page in sections) && (
            <a href="#Overview">{t("Return to overview")}</a>
          )}
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {errorLine}
          {modal === "Add host" &&
            (!secret ? (
              <>
                <p>
                  {t(
                    "Create a single-use enrollment token. It expires in 10 minutes.",
                  )}
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => action("agents/enrollment-tokens")}
                >
                  {t("Generate token")}
                </button>
              </>
            ) : (
              <>
                <p>{t("Copy this token now. It will only be shown once.")}</p>
                <Secret value={secret} />
                <p>
                  {t(
                    "On Linux, set SENTINEL_URL to your HTTPS endpoint and enter the token when prompted.",
                  )}
                </p>
                <code>
                  {
                    "read -rs ENROLLMENT_TOKEN\nexport ENROLLMENT_TOKEN\n./sentinel-agent"
                  }
                </code>
              </>
            ))}
          {modal === "Rotate credential" &&
            (secret ? (
              <>
                <p>
                  {t(
                    "Replace the credential in the local identity file and restart the agent.",
                  )}
                </p>
                <Secret value={secret} />
              </>
            ) : (
              <>
                <p>
                  {t("The current credential will stop working immediately.")}
                </p>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() => action("agents/" + key + "/rotate-token")}
                >
                  {t("Rotate credential")}
                </button>
              </>
            ))}
          {modal === "Remove host" && (
            <>
              <p>
                {russian
                  ? "Отозвать доступ и отключить мониторинг сервера " +
                    host?.hostname +
                    "? История инцидентов сохранится."
                  : "Revoke access for " +
                    host?.hostname +
                    " and remove it from monitoring? Incident history will be retained."}
              </p>
              <button
                className="danger"
                disabled={busy}
                onClick={async () => {
                  if (await action("agents/" + key, undefined, "DELETE"))
                    go("Infrastructure");
                }}
              >
                {t("Remove host")}
              </button>
            </>
          )}
          {modal === "Resolve incident" && (
            <>
              <p>
                {t("Mark this incident as resolved? You cannot reopen it.")}
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => action("incidents/" + key + "/resolve")}
              >
                {t("Confirm resolution")}
              </button>
            </>
          )}
          {modal.startsWith("New") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                if (f.steps)
                  action("runbooks", {
                    ...f,
                    steps: String(f.steps)
                      .split("\n")
                      .filter((s) => s.trim()),
                  });
                else action("incidents", f);
              }}
            >
              <label>
                {t("Title")}
                <input required maxLength={512} name="title" />
              </label>
              {modal === "New incident" ? (
                <>
                  <label>
                    {t("Host")}
                    <select name="agent_id">
                      {data.agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {label(data, a.id, t)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Severity")}
                    <select name="severity">
                      {["medium", "low", "high", "critical"].map((s) => (
                        <option key={s} value={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <label>
                  {t("Steps, one per line")}
                  <textarea name="steps" rows={5} required />
                </label>
              )}
              <button disabled={busy} className="primary">
                {t(
                  modal === "New incident"
                    ? "Create incident"
                    : "Create runbook",
                )}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);
