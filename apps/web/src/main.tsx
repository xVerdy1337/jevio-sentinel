import { useState, useEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Activity,
  FlaskConical,
  Home,
  Inbox,
  Search,
  SquarePen,
  Trash2,
  Sun,
  Moon,
  Pause,
  Circle,
  CircleDashed,
  CircleCheck,
  CircleDot,
  BookOpen,
  Cpu,
  HardDrive,
  MemoryStick,
  RotateCcw,
  ClipboardList,
  Box,
  ChevronRight,
  Copy,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ScanSearch,
  Server,
  Settings,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  standalone,
  api,
  ApiError,
  message,
  health,
  keys as resourceKeys,
  limit,
  type Data,
  type Incident,
  type Host,
} from "./core";
import { LanguageProvider, LanguageSwitch, useI18n } from "./i18n";
import { Investigate } from "./report";
import { useContentTransition } from "./useContentTransition";
import { useIncidentMotion } from "./useIncidentMotion";
import { Chart, Overview, pendingReviews } from "./metrics";
import "@fontsource-variable/inter/index.css";
import "./style.css";

function Preferences() {
  const { t } = useI18n();
  const [light, setLight] = useState(
    () => document.documentElement.dataset.theme === "light",
  );
  const label = t(light ? "Switch to dark theme" : "Switch to light theme");
  function toggle() {
    const theme = light ? "dark" : "light";
    const root = document.documentElement;
    // Switch the palette in one paint, without fading every label independently.
    root.setAttribute("data-changing-theme", "");
    root.dataset.theme = theme;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => root.removeAttribute("data-changing-theme")),
    );
    setLight(!light);
    try {
      localStorage.setItem("sentinel.theme", theme);
    } catch {
      /* Storage can be disabled. */
    }
  }
  return (
    <div className="preferences">
      <button
        className="theme-toggle"
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        {light ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      <LanguageSwitch />
    </div>
  );
}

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
  return (
    <span
      className={
        "badge " +
        (value === "Critical incident" ? "critical" : value.toLowerCase())
      }
    >
      {value === "acknowledged" ? t("In progress") : t(value)}
    </span>
  );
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
      <Preferences />
      <div className="poster">
        {brand}
        <h1>
          {t("Server monitoring")}
          <br />
          <em>{t("and incident investigation")}</em>
        </h1>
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
          {t("Sign in")}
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
    <dialog
      ref={ref}
      data-search={title === "Search" || undefined}
      onCancel={close}
      aria-labelledby="dialog-title"
    >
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
function IncidentList({
  action,
  busy,
  data,
}: {
  data: Data;
  busy: boolean;
  action: (path: string) => Promise<boolean>;
}) {
  const { t, locale, titleOf, russian } = useI18n();
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const relative = new Intl.RelativeTimeFormat(locale, { style: "short" });
  function ago(ts: number) {
    const seconds = Math.max(0, Math.floor((now - ts * 1000) / 1000));
    if (seconds < 60) return russian ? "только что" : "just now";
    if (seconds < 3600)
      return relative.format(-Math.floor(seconds / 60), "minute");
    if (seconds < 86400)
      return relative.format(-Math.floor(seconds / 3600), "hour");
    const localDay = (d: Date) =>
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const days =
      (localDay(new Date(now)) - localDay(new Date(ts * 1000))) / 86400000;
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      -days,
      "day",
    );
  }
  const [filter, set] = useState("All");
  const { groups, guardClick, beforeAction, choose } = useIncidentMotion(
    data.incidents,
    filter,
  );
  const statuses = [
    { key: "open", title: russian ? "Открытые" : "Open", icon: CircleDashed },
    { key: "acknowledged", title: t("In progress"), icon: CircleDot },
    {
      key: "confirmed",
      title: russian ? "Подтверждённые" : "Confirmed",
      icon: Circle,
    },
    {
      key: "resolved",
      title: russian ? "Закрытые" : "Resolved",
      icon: CircleCheck,
    },
  ];
  const incidents = data.incidents.filter(
    (i) => filter === "All" || i.status === filter,
  );
  return (
    <section
      className="panel list incident-history"
      aria-label={t("Incident history")}
    >
      <div
        className="status-filters"
        role="group"
        aria-label={t("Filter by status")}
      >
        {[{ key: "All", title: t("All") }, ...statuses].map((item) => (
          <button
            key={item.key}
            aria-pressed={filter === item.key}
            onClick={(e) => choose(e, item.key, set)}
          >
            {filter === item.key && (
              <span className="filter-fill" aria-hidden="true" />
            )}
            <span>{item.title}</span>
          </button>
        ))}
      </div>
      <div ref={groups} onClickCapture={guardClick}>
        {statuses.map(({ key, title, icon: Icon }) => {
          const rows = incidents.filter((i) => i.status === key);
          if (!rows.length) return null;
          return (
            <details
              key={key}
              open
              className="status-section"
              data-status={key}
            >
              <summary data-motion-key={"status-" + key}>
                <ChevronRight size={14} />
                <Icon size={15} className={"status-" + key} />
                {title}
                <span>{rows.length}</span>
              </summary>
              {rows.map((i) => {
                const host = data.agents.find((h) => h.id === i.agent_id);
                const exact = new Date(i.created_at * 1000);
                const step =
                  i.status === "open"
                    ? "acknowledge"
                    : i.status === "acknowledged"
                      ? "confirm"
                      : null;
                const caption = t(
                  step === "acknowledge" ? "Acknowledge" : "Confirm incident",
                );
                return (
                  <div
                    className="table incident-row"
                    key={i.id}
                    data-motion-key={i.id}
                  >
                    <Badge value={i.severity} />
                    <a className="incident-name" href={"#Incidents/" + i.id}>
                      <strong>{titleOf(i)}</strong>
                    </a>
                    {host ? (
                      <a
                        className="host-link"
                        title={t("Open host")}
                        href={"#Infrastructure/" + host.id}
                      >
                        <Server size={14} />
                        {host.hostname}
                      </a>
                    ) : (
                      <span>{t("Removed host")}</span>
                    )}

                    <time
                      tabIndex={0}
                      aria-label={exact.toLocaleString(locale)}
                      data-exact={exact.toLocaleString(locale)}
                      dateTime={exact.toISOString()}
                    >
                      {ago(i.created_at)}
                    </time>
                    <span
                      className="assignee"
                      title={russian ? "Исполнитель" : "Assignee"}
                    >
                      {data.assignees[i.id]}
                    </span>
                    <div className="row-actions">
                      {step && (
                        <button
                          disabled={busy}
                          title={caption}
                          aria-label={caption + " · " + titleOf(i)}
                          onClick={(e) => {
                            beforeAction(e, i);
                            void action("incidents/" + i.id + "/" + step);
                          }}
                        >
                          <span>
                            {step === "acknowledge"
                              ? caption
                              : russian
                                ? "Подтвердить"
                                : "Confirm"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </details>
          );
        })}
        {!incidents.length && (
          <p className="empty">{t("No incidents match this view.")}</p>
        )}
      </div>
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
          {russian ? "Перезапуски · " + c.restarts : c.restarts + " restarts"}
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
function QuickSearch({ data, close }: { data: Data; close: () => void }) {
  const { t, titleOf, russian } = useI18n();
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const hosts = new Map(data.agents.map((h) => [h.id, h.hostname]));
  const options = [
    ...data.agents.map((h) => ({
      path: "Infrastructure/" + h.id,
      text: h.hostname,
      info: t("Host"),
    })),
    ...data.incidents.map((i) => ({
      path: "Incidents/" + i.id,
      text: titleOf(i) ?? i.title,
      info: [hosts.get(i.agent_id), t(i.status)].filter(Boolean).join(" · "),
    })),
  ].filter((o) =>
    (o.text + " " + o.info).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function select(path: string) {
    close();
    go(path);
  }
  return (
    <>
      <input
        ref={input}
        aria-label={t("Search")}
        placeholder={russian ? "Сервер или инцидент" : "Host or incident"}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && options.length && !e.nativeEvent.isComposing)
            select(options[0].path);
        }}
      />
      <div className="search-results">
        {options.map((o) => (
          <button key={o.path} onClick={() => select(o.path)}>
            {o.text}
            <small>{o.info}</small>
          </button>
        ))}
        {!options.length && (
          <p>{russian ? "Ничего не найдено" : "No results"}</p>
        )}
      </div>
    </>
  );
}
const bookIcons: Record<string, typeof BookOpen> = {
  manual: ClipboardList,
  restart: RotateCcw,
  crash: Box,
  disk: HardDrive,
  ram: MemoryStick,
  cpu: Cpu,
};

type Book = Data["runbooks"][number];
function Runbooks({
  books,
  selected,
  select,
  show,
}: {
  books: Book[];
  selected: string;
  select: (id: string) => void;
  show: (name: string) => void;
}) {
  const { t, russian } = useI18n();
  const current = books.find((b) => b.id === selected) ?? books[0];
  if (!current)
    return (
      <p className="empty">
        {russian ? "Инструкций пока нет" : "No runbooks yet"}
      </p>
    );
  const title = (b: typeof current) =>
    b.kind === "custom" ? b.title : t(b.title);
  return (
    <section className="book-browser">
      {books.map((b, index) => {
        const Icon = bookIcons[b.kind] ?? BookOpen;
        const active = b === current;
        return (
          <div key={b.id} className="book-entry">
            <button
              className="book-choice"
              style={{ gridRow: index + 1 }}
              aria-pressed={active}
              onClick={() => select(b.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{title(b)}</span>
            </button>
            {active && (
              <article
                className="book-steps"
                data-selected={selected === b.id || undefined}
                style={{ gridRow: "1 / span " + books.length }}
              >
                <div className="book-toolbar">
                  <h2>{title(b)}</h2>
                  <button onClick={() => show("Edit runbook")}>
                    <SquarePen size={14} />
                    {t("Edit")}
                  </button>
                  <button onClick={() => show("Delete runbook")}>
                    <Trash2 size={14} />
                    {t("Delete")}
                  </button>
                </div>
                <ol>
                  {b.steps.map((step, j) => (
                    <li key={j}>{b.kind === "custom" ? step : t(step)}</li>
                  ))}
                </ol>
              </article>
            )}
          </div>
        );
      })}
    </section>
  );
}

function App() {
  const { t, russian, date, titleOf, decimal, locale } = useI18n();
  const [data, setData] = useState<Data | null>();
  const [route, routeTo] = useState(location.hash.slice(1) || "Overview");
  const [page, key, runId] = route.split("/");
  const pageContent = useContentTransition<HTMLElement>(route, "page");
  const [selectedBook, selectBook] = useState("");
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
  useEffect(() => {
    if (!data || modal) return;
    const search = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
        event.preventDefault();
        open(false);
        show("Search");
      }
    };
    document.addEventListener("keydown", search);
    return () => document.removeEventListener("keydown", search);
  }, [data, modal]);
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
  const revealDistance = useRef(0);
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
    const progress =
      resizeMotion.current[0]?.effect?.getComputedTiming().progress ?? 1;
    const remaining = revealDistance.current * (1 - progress);
    resizeMotion.current.forEach((animation) => animation.cancel());
    resizeMotion.current = [];
    flushSync(() => setCompact(!compact));
    if (animate) {
      const after = items.map((item) => item.getBoundingClientRect());
      const timing = {
        duration: 250,
        easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      };
      // Reveal the new area without scaling the text and charts inside it.
      const distance = Math.max(
        0,
        Math.abs(before[0].left - after[0].left) - remaining,
      );
      revealDistance.current = distance;
      const edge = compact ? rail : panel;
      const inset = compact
        ? "inset(0 " + distance + "px 0 0)"
        : "inset(0 0 0 " + distance + "px)";
      resizeMotion.current.push(
        edge.animate([{ clipPath: inset }, { clipPath: "inset(0)" }], timing),
      );
      items.forEach((item, index) => {
        const from = before[index],
          to = after[index];
        // A display:none link has no meaningful starting or ending position.
        if (item === panel || !from.width || !to.width) return;
        const dx = from.left - to.left,
          dy = from.top - to.top;
        if (!dx && !dy) return;
        resizeMotion.current.push(
          item.animate(
            [
              { transform: "translate(" + dx + "px," + dy + "px)" },
              { transform: "none" },
            ],
            timing,
          ),
        );
      });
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
  const cadence = data?.investigations.some((r) =>
    ["queued", "running"].includes(r.status),
  )
    ? 2
    : 15;
  const polling = !standalone && auto && !busy && !modal;
  useEffect(() => {
    if (!data || !polling) return;
    const id = setInterval(load, cadence * 1000);
    return () => clearInterval(id);
  }, [data, polling, cadence]);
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
      if (path === "runbooks" && res.id) selectBook(res.id);
      if (method === "DELETE" && path.startsWith("runbooks/")) selectBook("");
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
  if (!data && standalone)
    return (
      <main className="empty">
        <button onClick={() => location.reload()}>
          {russian
            ? "Не удалось открыть демо. Повторить"
            : "Demo unavailable. Retry"}
        </button>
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
  const book =
    data.runbooks.find((b) => b.id === selectedBook) ?? data.runbooks[0];
  const bookText = (value: string) =>
    book.kind === "custom" ? value : t(value);
  const editing = modal === "Edit runbook";
  const live = data.incidents.filter(active);
  const reviews = key === "review" ? pendingReviews(data) : data.investigations;
  const host = data.agents.find((h) => h.id === key);
  const incident = data.incidents.find((i) => i.id === key);
  const runs = data.investigations.filter((r) => r.incident_id === key);
  const run = runs.find((r) => r.id === runId) ?? runs[0];
  const demo = data.agents.some((a) => a.demo);
  const addHost = !standalone && (
    <button className="primary" onClick={() => show("Add host")}>
      {t("Add host")}
    </button>
  );
  const historyPage = page === "Incidents" && !incident;
  const newIncident =
    !standalone && data.agents.length ? (
      <button className="primary" onClick={() => show("New incident")}>
        {t("New incident")}
      </button>
    ) : (
      addHost
    );
  const demoButton = !demo && (
    <button disabled={busy} onClick={() => action("demo")}>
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
        <div
          className="shortcut-rail"
          role="group"
          aria-label={russian ? "Быстрые действия" : "Shortcuts"}
        >
          {brand}
          {(["Overview", "Incidents", "Search", "Settings"] as const).map(
            (item) => {
              const Icon = {
                Overview: Home,
                Incidents: Inbox,
                Search,
                Settings,
              }[item];
              const name = t(item) + (item === "Search" ? " (Ctrl+K)" : "");
              return (
                <button
                  key={item}
                  className={item === "Settings" ? "rail-settings" : undefined}
                  title={name}
                  aria-label={name}
                  aria-current={page === item ? "page" : undefined}
                  onClick={() =>
                    item === "Search" ? show("Search") : go(item)
                  }
                >
                  <Icon size={16} />
                  {item === "Incidents" && live.length > 0 && (
                    <i aria-hidden="true" />
                  )}
                </button>
              );
            },
          )}
        </div>
        <div className="sidebar-top">
          {brand}
          {!standalone && data.agents.length > 0 && !historyPage && (
            <button
              className="create-shortcut"
              aria-label={t("New incident")}
              title={t("New incident")}
              onClick={() => show("New incident")}
            >
              <SquarePen size={15} />
            </button>
          )}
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
        </div>
        <nav aria-label={t("Workspace")}>
          {Object.entries(sections).map(([title, Icon], idx) => (
            <div key={title}>
              {title === "Settings" && data.agents.length > 0 && (
                <div className="server-nav">
                  <div className="caption">{t("Hosts")}</div>
                  {data.agents.map((h) => {
                    const critical = live.some(
                      (i) => i.agent_id === h.id && i.severity === "critical",
                    );
                    const state = critical ? "critical" : health(h, live);
                    return (
                      <a
                        key={h.id}
                        href={"#Infrastructure/" + h.id}
                        aria-current={host?.id === h.id ? "page" : undefined}
                        title={
                          h.hostname +
                          " · " +
                          t(critical ? "Critical incident" : state)
                        }
                      >
                        <i
                          className={"signal " + state.toLowerCase()}
                          aria-hidden="true"
                        />
                        <span>{h.hostname}</span>
                      </a>
                    );
                  })}
                </div>
              )}
              {(idx === 0 || idx === 3) && (
                <div className="caption">
                  {t(idx === 0 ? "Monitor" : "Respond")}
                </div>
              )}
              <a
                aria-label={t(title)}
                href={"#" + title}
                onClick={() => {
                  if (nav) {
                    open(false);
                    menuButton.current?.focus();
                  }
                }}
                aria-current={
                  title === page && !(host && !compact && !mobile)
                    ? "page"
                    : undefined
                }
              >
                <Icon size={18} strokeWidth={title === page ? 2 : 1.65} />
                <span className="nav-label">{t(title)}</span>
                {title === "Incidents" && live.length > 0 && (
                  <span
                    className={
                      "count" +
                      (live.some((i) => i.severity === "critical")
                        ? " urgent"
                        : "")
                    }
                  >
                    {live.length}
                  </span>
                )}
              </a>
            </div>
          ))}
        </nav>
        <div className="user">
          <div>
            <strong>{data.username}</strong>
            <small>{t("Administrator")}</small>
          </div>
          {!standalone && (
            <button
              title={t("Sign out")}
              aria-label={t("Sign out")}
              onClick={() => action("auth/logout")}
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </aside>
      <div className="main" data-page={page} ref={content}>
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
            <span>{data.workspace}</span>
            <ChevronRight size={14} />
            <a href={"#" + page}>{t(page)}</a>
            {demo && (
              <span className="demo" title={t("Demo data")}>
                <FlaskConical size={15} aria-hidden="true" />
                <span>{t("Demo")}</span>
              </span>
            )}
          </div>
          <div className="row tools">
            {standalone ? (
              <>
                <a
                  href="https://github.com/xVerdy1337/jevio-sentinel"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub
                </a>
                <button
                  title={russian ? "Сбросить демо" : "Reset demo"}
                  aria-label={russian ? "Сбросить демо" : "Reset demo"}
                  onClick={() => {
                    location.hash = "Overview";
                    location.reload();
                  }}
                >
                  <RefreshCw size={15} />
                  {!mobile && (russian ? "Сбросить демо" : "Reset demo")}
                </button>
              </>
            ) : (
              <>
                <button
                  className="poll"
                  aria-label={t("Auto-refresh")}
                  title={
                    t("Auto-refresh") +
                    " · " +
                    (polling ? cadence + (russian ? " с" : " s") : t("Paused"))
                  }
                  aria-pressed={auto}
                  onClick={() => refresh(!auto)}
                >
                  {polling ? <Activity size={15} /> : <Pause size={14} />}
                  <span>
                    {polling
                      ? (russian ? "Авто · " : "Auto · ") +
                        cadence +
                        (russian ? " с" : " s")
                      : t("Paused")}
                  </span>
                </button>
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
                      {
                        "--rotation": turns * 360 + "deg",
                      } as React.CSSProperties
                    }
                  />
                </button>
              </>
            )}
            {page === "Overview" && !mobile && (
              <>
                {demoButton}
                {addHost}
              </>
            )}
            {historyPage && !mobile && newIncident}
            <Preferences />
          </div>
        </header>
        <main ref={pageContent}>
          {!modal && errorLine}
          {(page === "Overview" || historyPage) && !mobile ? (
            <h1 className="sr-only">{t(page)}</h1>
          ) : (
            <div
              className={
                incident ? "spread title incident-title" : "spread title"
              }
            >
              <div>
                <h1>{titleOf(incident) ?? host?.hostname ?? t(page)}</h1>
                {incident && (
                  <div className="row">
                    <Badge value={incident.severity} />
                    <Badge value={incident.status} />
                    {data.agents.find((a) => a.id === incident.agent_id)
                      ?.hostname ?? t("Removed host")}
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
                {historyPage && newIncident}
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
                        className="primary"
                        disabled={busy}
                        onClick={() =>
                          action("incidents/" + key + "/acknowledge")
                        }
                      >
                        {t("Acknowledge")}
                      </button>
                    )}
                    {incident.status === "acknowledged" && (
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => action("incidents/" + key + "/confirm")}
                      >
                        {t("Confirm incident")}
                      </button>
                    )}
                    {!standalone && (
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
                        {t("Run investigation")}
                      </button>
                    )}
                    {active(incident) && (
                      <button
                        className="resolve"
                        disabled={busy}
                        onClick={() => show("Resolve incident")}
                      >
                        {t("Resolve")}
                      </button>
                    )}
                  </>
                )}
                {page === "Runbooks" && (
                  <button
                    className="primary"
                    onClick={() => show("New runbook")}
                  >
                    {t("New runbook")}
                  </button>
                )}
              </div>
            </div>
          )}
          {page === "Overview" && (
            <Overview data={data} go={go} action={action} busy={busy} />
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
                    className="line host-comparison"
                    key={a.id}
                    onClick={() => go("Infrastructure/" + a.id)}
                  >
                    <div>
                      <strong>{label(data, a.id, t)}</strong>
                      <small>
                        {a.platform} · {a.architecture}
                      </small>
                    </div>
                    {resourceKeys.map((k) => {
                      const value = a.history.at(-1)?.[k];
                      return (
                        <span key={k} className="comparison-value">
                          {t(
                            k === "ram" ? "RAM" : k === "disk" ? "Disk" : "CPU",
                          )}
                          <strong
                            className={
                              value !== undefined && value >= limit[k]
                                ? "hot"
                                : ""
                            }
                          >
                            {value === undefined ? "—" : decimal(value) + "%"}
                          </strong>
                        </span>
                      );
                    })}
                    <Badge
                      value={
                        live.some(
                          (i) =>
                            i.agent_id === a.id && i.severity === "critical",
                        )
                          ? "Critical incident"
                          : health(a, live)
                      }
                    />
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
                <Investigate
                  key={run?.id ?? incident.id}
                  r={run}
                  runs={runs}
                  updated={last}
                  i={incident}
                  action={action}
                  busy={busy}
                />
              </>
            ) : (
              <IncidentList action={action} busy={busy} data={data} />
            ))}
          {page === "Investigations" && (
            <section className="panel list">
              {key === "review" && (
                <div className="spread heading">
                  <h2>
                    {t("Awaiting review")} · {reviews.length}
                  </h2>
                  <button className="link" onClick={() => go("Investigations")}>
                    {t("All investigations")}
                  </button>
                </div>
              )}
              {reviews.map((r) => (
                <button
                  className="line"
                  key={r.id}
                  onClick={() => go("Incidents/" + r.incident_id + "/" + r.id)}
                >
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
                </button>
              ))}
              {!reviews.length && key !== "review" && (
                <p className="empty">
                  {t("Open an incident to start an investigation.")}
                </p>
              )}
            </section>
          )}
          {page === "Runbooks" && (
            <Runbooks
              books={data.runbooks}
              selected={selectedBook}
              select={selectBook}
              show={show}
            />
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
              {standalone ? (
                <p>
                  {russian
                    ? "В демо используются сохранённые данные. Изменения видны только в этой вкладке и сбрасываются при перезагрузке."
                    : "This demo uses sample data. Changes stay in this tab until you reload."}
                </p>
              ) : (
                <>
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
                </>
              )}
            </section>
          )}
          {!(page in sections) && (
            <a href="#Overview">{t("Return to overview")}</a>
          )}
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Search" && <QuickSearch data={data} close={close} />}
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
          {modal === "Delete runbook" && book && (
            <>
              <p className="book-confirm">
                {russian
                  ? "Удалить инструкцию «" +
                    bookText(book.title) +
                    "» и все её шаги?"
                  : "Delete “" + bookText(book.title) + "” and all its steps?"}
              </p>
              <div className="book-toolbar">
                <button onClick={close}>{t("Cancel")}</button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => action("runbooks/" + book.id, {}, "DELETE")}
                >
                  {t("Delete")}
                </button>
              </div>
            </>
          )}
          {(modal.startsWith("New") || editing) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                if (modal === "New incident") {
                  void action("incidents", f);
                  return;
                }
                const title = String(f.title).trim();
                const steps = String(f.steps)
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean);
                if (
                  !title ||
                  !steps.length ||
                  steps.length > 20 ||
                  steps.some((line) => line.length > 512)
                ) {
                  fail(
                    russian
                      ? "Укажите название и от 1 до 20 шагов. В каждом шаге до 512 символов."
                      : "Enter a title and 1 to 20 steps of up to 512 characters each.",
                  );
                  return;
                }
                void action(
                  editing ? "runbooks/" + book.id : "runbooks",
                  { title, steps },
                  editing ? "PUT" : "POST",
                );
              }}
            >
              <label>
                {t("Title")}
                <input
                  required
                  maxLength={512}
                  name="title"
                  defaultValue={editing ? bookText(book.title) : ""}
                />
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
                  <textarea
                    name="steps"
                    rows={6}
                    required
                    defaultValue={
                      editing ? book.steps.map(bookText).join("\n") : ""
                    }
                  />
                  <small>
                    {russian
                      ? "До 20 шагов, по 512 символов каждый."
                      : "Up to 20 steps, 512 characters each."}{" "}
                    {standalone &&
                      (russian
                        ? "В демо изменения сохраняются до перезагрузки страницы."
                        : "Demo changes last until you reload.")}
                  </small>
                </label>
              )}
              <button disabled={busy} className="primary">
                {t(
                  modal === "New incident"
                    ? "Create incident"
                    : editing
                      ? "Save changes"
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
