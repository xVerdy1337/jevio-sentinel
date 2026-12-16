import { useState, useEffect, useRef, type ReactNode } from "react";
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
  Database,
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
  date,
  health,
  type Data,
  type Incident,
  type Run,
  type Host,
  type Schema,
} from "./core";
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
        fill="#49dfbf"
        d="M18 1 34 8v11L18 37 2 19V8l7 3v6l9 10 9-10v-5l-9-4-5 2-8-4z"
      />
      <path fill="#9bffdd" d="m12 14 6-3 6 3v2l-6 7-6-7z" />
    </svg>
    Jevio <span>Sentinel</span>
  </div>
);
function Badge({ value }: { value: string }) {
  return <span className={"badge " + value.toLowerCase()}>{value}</span>;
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
  return (
    <main className="login">
      <div className="poster">
        {brand}
        <div>
          <h1>
            Your infrastructure.
            <br />
            <em>Understood.</em>
          </h1>
          <p>
            Monitor hosts, investigate incidents and review evidence in one
            workspace.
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
              stroke={i % 7 ? "#58f4d7" : "#bcabff"}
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
        <h1>Sign in</h1>
        <p>Access your Sentinel workspace.</p>
        <label>
          Username
          <input
            name="username"
            required
            autoComplete="username"
            defaultValue="admin"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            name="password"
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          Sign in <ArrowRight size={17} />
        </button>
        <small>Use the administrator password set during installation.</small>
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
        <h2 id="dialog-title">{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Secret({ value }: { value: string }) {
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
        {msg}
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
      {failure && <p role="alert">{failure}</p>}
      <div className="columns">
        <div className="stack">
          {report ? (
            <>
              <section className="panel copy">
                <div className="spread">
                  <h2>
                    <ScanSearch size={19} />
                    Root cause analysis
                  </h2>
                  <Badge
                    value={Math.round(report.confidence * 100) + "% confidence"}
                  />
                </div>
                <h3>
                  {analyst && !analyst.model.startsWith("rules")
                    ? "Model hypothesis · " + analyst.model
                    : "Working hypothesis"}
                </h3>
                <p>{report.summary}</p>
                {facts
                  .filter((f) => f.source_type === "metrics")
                  .map((f) => (
                    <small key={f.id}>
                      {date(f.observed_at)} · {f.description}
                    </small>
                  ))}
                <small>
                  Confidence is an estimate. Verify it against the evidence.
                </small>
                <h3>Alternative explanation</h3>
                <p>{report.alternative}</p>
              </section>
              <section className="panel copy">
                <h2>
                  <ShieldCheck size={19} />
                  Recommended plan
                </h2>
                <ol>
                  {report.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <h3>Risk</h3>
                <p>{report.risk}</p>
                <h3>Rollback</h3>
                <p>{report.rollback}</p>
                {r?.approved_at ? (
                  <p className="accent">
                    <Check />
                    Plan approved · {date(r.approved_at)}
                  </p>
                ) : (
                  <>
                    <p>Approval records your review. No commands will run.</p>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        action("recommendations/" + r?.id + "/approve")
                      }
                    >
                      Approve plan
                    </button>
                  </>
                )}
              </section>
            </>
          ) : (
            <p role="status">
              {r?.status === "failed"
                ? "Investigation failed. Run it again."
                : r
                  ? "Investigating · " + r.current_stage
                  : "Start an investigation to collect evidence."}
            </p>
          )}
          <section className="panel copy">
            <h2>Evidence</h2>
            {facts.map((f) => (
              <div className="item" key={f.id}>
                <small>
                  {f.id} · {f.source_type} · {date(f.observed_at)}
                </small>
                <div>{f.description}</div>
              </div>
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel copy">
            <h2>Agent activity</h2>
            {steps.map((s) => (
              <details key={s.id}>
                <summary>
                  {s.agent_type}{" "}
                  <small>
                    {s.model} · {s.duration_ms} ms
                  </small>
                </summary>
                <p>{s.output.description}</p>
                {s.output.limitations.map((l, j) => (
                  <p key={j}>{l}</p>
                ))}
                <small>
                  {s.output.evidence_ids.join(", ")}{" "}
                  {s.token_usage.input !== undefined &&
                    " · " +
                      (s.token_usage.input + s.token_usage.output) +
                      " tokens"}
                </small>
              </details>
            ))}
          </section>
          <section className="panel copy">
            <h2>
              <Clock3 size={17} />
              Timeline
            </h2>
            {timeline.map((t) => (
              <div className="item" key={t.id}>
                <small>{date(t.created_at)}</small>
                <div>{t.message}</div>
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
  const [filter, set] = useState("All");
  const incidents = data.incidents
    .filter((i) =>
      overview ? active(i) : filter === "All" || filter === i.status,
    )
    .slice(0, overview ? 5 : undefined);
  return (
    <section className="panel list">
      <div className="spread heading">
        <h2>{overview ? "Active incidents" : "Incident history"}</h2>
        {overview ? (
          <button className="link" onClick={() => go("Incidents")}>
            View all
            <ArrowRight size={15} />
          </button>
        ) : (
          <select
            aria-label="Filter by status"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {["All", "open", "acknowledged", "resolved"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      <div className="table header">
        <span>Severity</span>
        <span>Incident</span>
        <span>Host</span>
        <span>Status</span>
        <span>Detected</span>
      </div>
      {incidents.map((i) => (
        <button
          className="table"
          key={i.id}
          onClick={() => go("Incidents/" + i.id)}
        >
          <Badge value={i.severity} />
          <strong>{i.title}</strong>
          <span>{label(data, i.agent_id)}</span>
          <Badge value={i.status} />
          <span>{date(i.created_at)}</span>
          <ChevronRight size={15} />
        </button>
      ))}
      {!incidents.length && (
        <p className="empty">
          {overview ? "No active incidents." : "No incidents match this view."}
        </p>
      )}
    </section>
  );
}
function label(data: Data, id: string) {
  const a = data.agents.find((a) => a.id === id);
  return a ? a.hostname + (a.demo ? " · Demo" : "") : "Removed host";
}
function Containers({ agents }: { agents: Host[] }) {
  const cs = agents.flatMap((a) =>
    a.containers.map((c) => (
      <div key={a.id + c.name} className="line">
        <div>
          <strong>{c.name}</strong>
          <small>
            {c.image} · {a.hostname}
            {a.demo ? " · Demo" : ""}
          </small>
        </div>
        <span>{c.restarts} restarts</span>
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
          No containers reported. Configure the agent’s read-only Docker proxy.
        </p>
      )}
    </section>
  );
}
function App() {
  const [data, setData] = useState<Data | null>();
  const [route, routeTo] = useState(location.hash.slice(1) || "Overview");
  const [page, key, runId] = route.split("/");
  const [modal, show] = useState("");
  const [secret, setSecret] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [nav, open] = useState(false);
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
        Connecting to Sentinel…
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
      Add host
    </button>
  );
  const demoButton = !demo && (
    <button disabled={busy} onClick={() => action("demo")}>
      <FlaskConical size={16} />
      Load demo
    </button>
  );
  const errorLine = error && (
    <p role="alert" className="error">
      {error}
    </p>
  );
  return (
    <div className="shell">
      <aside className={nav ? "expanded" : ""}>
        {brand}
        <nav aria-label="Workspace">
          {Object.entries(sections).map(([title, Icon], idx) => (
            <div key={title}>
              {[0, 3, 6].includes(idx) && (
                <div className="caption">
                  {idx === 0 ? "Monitor" : idx === 3 ? "Respond" : "System"}
                </div>
              )}
              <a
                href={"#" + title}
                onClick={() => open(false)}
                aria-current={title === page ? "page" : undefined}
              >
                <Icon size={18} />
                {title}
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
            <small>Administrator</small>
          </div>
          <button aria-label="Sign out" onClick={() => action("auth/logout")}>
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="spread">
          <div className="row">
            <button
              className="mobile"
              onClick={() => open(!nav)}
              aria-label="Toggle navigation"
              aria-expanded={nav}
            >
              <Menu size={20} />
            </button>
            <Database size={15} />
            <span>{data.workspace}</span>
            <ChevronRight size={15} />
            <a href={"#" + page}>{page}</a>
          </div>
          <div className="row">
            {demo && (
              <span className="demo">
                <FlaskConical size={14} />
                Demo data
              </span>
            )}
            <button
              className="refresh"
              aria-label="Refresh data"
              onClick={() => {
                fail("");
                void load();
              }}
            >
              <RefreshCw size={15} />
              <span>Updated {new Date(last).toLocaleTimeString("en-GB")}</span>
            </button>
          </div>
        </header>
        <main>
          {!modal && errorLine}
          <div className="spread title">
            <div>
              <h1>{incident?.title ?? host?.hostname ?? page}</h1>
              {incident && (
                <div className="row">
                  <Badge value={incident.severity} />
                  <Badge value={incident.status} />
                  {label(data, incident.agent_id)}
                </div>
              )}
              {host && (
                <p>
                  {host.platform} · {host.architecture} · Agent{" "}
                  {host.agent_version} · Last seen{" "}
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
                    New incident
                  </button>
                ) : (
                  addHost
                ))}
              {host && !host.demo && (
                <>
                  <button onClick={() => show("Rotate credential")}>
                    Rotate credential
                  </button>
                  <button
                    className="danger"
                    onClick={() => show("Remove host")}
                  >
                    Remove host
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
                      Acknowledge
                    </button>
                  )}
                  {active(incident) && (
                    <button
                      disabled={busy}
                      onClick={() => show("Resolve incident")}
                    >
                      Resolve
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
                    Run investigation
                  </button>
                </>
              )}
              {page === "Runbooks" && (
                <button className="primary" onClick={() => show("New runbook")}>
                  <Plus size={16} />
                  New runbook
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
                  <h2>Network counters</h2>
                  <p>
                    Received{" "}
                    {host.history.at(-1)?.rx_bytes.toLocaleString() ?? "—"}{" "}
                    bytes · Sent{" "}
                    {host.history.at(-1)?.tx_bytes.toLocaleString() ?? "—"}{" "}
                    bytes
                  </p>
                  <h2>Latest logs</h2>
                  {host.logs.length ? (
                    host.logs.map((l, i) => <code key={i}>{l}</code>)
                  ) : (
                    <p>No log lines in the latest sample.</p>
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
                      <strong>{label(data, a.id)}</strong>
                      <small>
                        {a.platform} · {a.architecture}
                      </small>
                    </div>
                    <span>CPU {a.history.at(-1)?.cpu.toFixed(1) ?? "—"}%</span>
                    <span>RAM {a.history.at(-1)?.ram.toFixed(1) ?? "—"}%</span>
                    <Badge value={health(a, live)} />
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!data.agents.length && (
                  <p className="empty">Add a host to begin.</p>
                )}
              </section>
            ))}
          {page === "Containers" && <Containers agents={data.agents} />}
          {page === "Incidents" &&
            (incident ? (
              <>
                {runs.length > 1 && (
                  <select
                    aria-label="Investigation history"
                    value={run?.id}
                    onChange={(e) =>
                      go("Incidents/" + key + "/" + e.target.value)
                    }
                  >
                    {runs.map((r, j) => (
                      <option key={r.id} value={r.id}>
                        Run {runs.length - j} · {date(r.created_at)} ·{" "}
                        {r.status}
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
                      {
                        data.incidents.find((i) => i.id === r.incident_id)
                          ?.title
                      }
                    </strong>
                    <small>{date(r.created_at)}</small>
                  </div>
                  <span>{r.current_stage}</span>
                  <Badge value={r.status} />
                  <ChevronRight size={15} />
                </button>
              ))}
              {!data.investigations.length && (
                <p className="empty">
                  Open an incident to start an investigation.
                </p>
              )}
            </section>
          )}
          {page === "Runbooks" && (
            <section className="panel copy">
              {data.runbooks.map((b) => (
                <details key={b.id}>
                  <summary>{b.title}</summary>
                  <ol>
                    {b.steps.map((s, j) => (
                      <li key={j}>{s}</li>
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
                Workspace
              </h2>
              <p>Analysis provider · {data.model}</p>
              <p>Approval only. Remote execution is disabled.</p>
              <label className="row">
                <input
                  type="checkbox"
                  checked={auto}
                  onChange={(e) => refresh(e.target.checked)}
                />
                Refresh data automatically
              </label>
              {demoButton}
              <button onClick={() => action("auth/logout")}>Sign out</button>
            </section>
          )}
          {!(page in sections) && <a href="#Overview">Return to overview</a>}
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {errorLine}
          {modal === "Add host" &&
            (!secret ? (
              <>
                <p>
                  Create a single-use enrollment token. It expires in 10
                  minutes.
                </p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => action("agents/enrollment-tokens")}
                >
                  Generate token
                </button>
              </>
            ) : (
              <>
                <p>Copy this token now. It will only be shown once.</p>
                <Secret value={secret} />
                <p>
                  On Linux, set SENTINEL_URL to your HTTPS endpoint and enter
                  the token when prompted.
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
                  Replace the credential in the local identity file and restart
                  the agent.
                </p>
                <Secret value={secret} />
              </>
            ) : (
              <>
                <p>The current credential will stop working immediately.</p>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() => action("agents/" + key + "/rotate-token")}
                >
                  Rotate credential
                </button>
              </>
            ))}
          {modal === "Remove host" && (
            <>
              <p>
                Revoke access for {host?.hostname} and remove it from
                monitoring? Incident history will be retained.
              </p>
              <button
                className="danger"
                disabled={busy}
                onClick={async () => {
                  if (await action("agents/" + key, undefined, "DELETE"))
                    go("Infrastructure");
                }}
              >
                Remove host
              </button>
            </>
          )}
          {modal === "Resolve incident" && (
            <>
              <p>Mark this incident as resolved? You cannot reopen it.</p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => action("incidents/" + key + "/resolve")}
              >
                Confirm resolution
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
                Title
                <input required maxLength={512} name="title" />
              </label>
              {modal === "New incident" ? (
                <>
                  <label>
                    Host
                    <select name="agent_id">
                      {data.agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {label(data, a.id)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Severity
                    <select name="severity">
                      {["medium", "low", "high", "critical"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <label>
                  Steps, one per line
                  <textarea name="steps" rows={5} required />
                </label>
              )}
              <button disabled={busy} className="primary">
                Create {modal.slice(4)}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
