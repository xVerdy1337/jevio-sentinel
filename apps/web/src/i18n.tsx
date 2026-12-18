import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useId,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Globe, Check } from "lucide-react";
import { ru } from "./ru";
import type { Incident, Schema } from "./core";

type Lang = "ru" | "en";
const key = "sentinel.language";
const LanguageContext = createContext<{
  lang: Lang;
  change: (lang: Lang) => void;
} | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(() => {
    try {
      return localStorage.getItem(key) === "en" ? "en" : "ru";
    } catch {
      return "ru";
    }
  });
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  function change(next: Lang) {
    set(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Storage may be disabled in a private window. */
    }
  }
  return (
    <LanguageContext.Provider value={{ lang, change }}>
      {children}
    </LanguageContext.Provider>
  );
}
const languages = { ru: "Русский", en: "English" } as const;
export function LanguageSwitch() {
  const { lang, change, t } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function choose(code: Lang, pointer: boolean) {
    if (code === lang) return close();
    const apply = () => {
      change(code);
      close();
    };
    if (pointer && document.startViewTransition) {
      // Capture the translation and dismissal together, without remounting the page.
      document.startViewTransition(() => flushSync(apply));
    } else {
      apply();
    }
  }
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  return (
    <div
      className="language"
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          close();
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const down = e.key === "ArrowDown";
          const options =
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "[aria-pressed]",
            );
          setOpen(true);
          const next = Array.from(options).indexOf(
            e.target as HTMLButtonElement,
          );
          const index =
            next < 0
              ? down
                ? 0
                : options.length - 1
              : (next + (down ? 1 : -1) + options.length) % options.length;
          requestAnimationFrame(() => options[index]?.focus());
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="language-trigger"
        aria-label={t("Language")}
        title={t("Language") + " · " + languages[lang]}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <Globe size={18} aria-hidden="true" />
      </button>
      <div
        className="language-options"
        id={id}
        inert={!open}
        aria-hidden={!open}
        role="group"
        aria-label={t("Language")}
      >
        {(Object.keys(languages) as Lang[]).map((code) => (
          <button
            type="button"
            key={code}
            lang={code}
            aria-pressed={code === lang}
            onClick={(e) => choose(code, e.detail > 0)}
          >
            {languages[code]}
            {code === lang && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
export function useI18n() {
  const state = useContext(LanguageContext);
  if (!state) throw Error("Missing language context");
  const russian = state.lang === "ru";
  const locale = russian ? "ru-RU" : "en-GB";
  const t = (text: string) =>
    russian && Object.hasOwn(ru, text) ? ru[text] : text;
  const date = (ts: number) =>
    new Date(ts * 1000).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  const time = (ts: number) =>
    new Date(ts * 1000).toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    });
  const decimal = (value?: number) =>
    value?.toLocaleString(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) ?? "—";
  function titleOf(i?: Incident) {
    if (!i || i.kind === "manual") return i?.title;
    const [text, ...suffix] = i.title.split(" · ");
    return [t(text), ...suffix].join(" · ");
  }
  function event(text: string) {
    if (!russian) return text;
    return t(text)
      .replace(/^Acknowledged by /, "Взял в работу · ")
      .replace(/^Confirmed by /, "Подтвердил инцидент · ")
      .replace(/^Resolved by /, "Закрыл инцидент · ")
      .replace(/^Plan approved by /, "Одобрил план · ");
  }
  function finding(text: string) {
    if (!russian) return text;
    if (Object.hasOwn(ru, text)) return t(text);
    if (text.startsWith("CPU ") && text.includes(" · RAM "))
      return text
        .replace(" · RAM ", " · ОЗУ ")
        .replace(" · Disk ", " · Диск ")
        .replace(/(\d)\.(\d)/g, "$1,$2")
        .replace(
          " · RAM increased by over 10 percentage points.",
          " · Расход памяти вырос более чем на 10 процентных пунктов.",
        );
    return text
      .replace(
        /^(\d+) recent log lines, (\d+) containing error\.$/,
        "Последних записей журнала — $1, из них с ошибками — $2.",
      )
      .replace(
        /^(\d+) cumulative restarts across (\d+) containers\.$/,
        "Всего перезапусков — $1. Контейнеров — $2.",
      )
      .replace(
        /^(Critical|High|Medium|Low) · (cpu|ram|disk|crash|restart|manual) on (.+)\. Review metrics, logs and changes\.$/,
        (_, severity, kind, host) =>
          t(severity.toLowerCase()) +
          " важность · " +
          host +
          " · " +
          {
            cpu: "процессор",
            ram: "память",
            disk: "диск",
            crash: "остановка",
            restart: "перезапуск",
            manual: "ручная регистрация",
          }[kind as string] +
          ". Проверьте метрики, журналы и изменения.",
      );
  }
  function evidence(f: Schema["Evidence"], i: Incident) {
    if (!russian || f.source_type === "log") return f.description;
    if (f.source_type === "incident") return titleOf(i);
    if (f.source_type === "docker")
      return f.description.replace(
        / · (\w+) · (\d+) restarts$/,
        (_, status, count) => " · " + t(status) + " · перезапусков — " + count,
      );
    return finding(f.description);
  }
  return {
    ...state,
    russian,
    locale,
    t,
    date,
    time,
    decimal,
    titleOf,
    event,
    finding,
    evidence,
  };
}
