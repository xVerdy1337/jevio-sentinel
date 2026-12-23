import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { standalone, type Schema } from "./core";
import { useI18n } from "./i18n";

const limit = 20;
type Fields = Schema["Book"];

export function BookEditor({
  initial,
  busy,
  close,
  save,
}: {
  initial?: Fields;
  busy: boolean;
  close: () => void;
  save: (fields: Fields) => void;
}) {
  const { t, russian: ru } = useI18n();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [rows, setRows] = useState(() =>
    (initial?.steps ?? [""]).map((text, id) => ({ id, text })),
  );
  const next = useRef(rows.length);
  const form = useRef<HTMLFormElement>(null);
  const focus = useRef<number | null>(null);
  useLayoutEffect(() => {
    const inputs = form.current!.querySelectorAll<HTMLTextAreaElement>(
      ".step-field textarea",
    );
    let observer: ResizeObserver | undefined;
    if (!CSS.supports("field-sizing", "content")) {
      const resize = () => {
        form.current?.querySelectorAll("textarea").forEach((input) => {
          input.style.height = "auto";
          input.style.height = input.scrollHeight + "px";
        });
      };
      resize();
      let width = 0;
      observer = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width !== width) {
          width = entry.contentRect.width;
          resize();
        }
      });
      observer.observe(form.current!);
    }
    if (focus.current !== null) {
      const field = inputs[focus.current];
      field.focus();
      field.scrollIntoView({ block: "nearest" });
      focus.current = null;
    }
    return () => observer?.disconnect();
  }, [rows, title]);

  function insert(index: number) {
    if (rows.length >= limit) return;
    const copy = [...rows];
    copy.splice(index, 0, { id: next.current++, text: "" });
    focus.current = index;
    setRows(copy);
  }
  function change(index: number, value: string) {
    const lines = value.split("\n");
    const copy = [...rows];
    if (lines.length > 1 && rows.length + lines.length - 1 <= limit) {
      copy.splice(
        index,
        1,
        ...lines.map((text, i) => ({
          text,
          id: i ? next.current++ : rows[index].id,
        })),
      );
      focus.current = index + lines.length - 1;
    } else copy[index] = { ...rows[index], text: value };
    setRows(copy);
  }
  function move(index: number, to: number) {
    const copy = [...rows];
    copy.splice(to, 0, ...copy.splice(index, 1));
    focus.current = to;
    setRows(copy);
  }
  function remove(index: number) {
    focus.current = Math.min(index, rows.length - 2);
    setRows(rows.filter((_, i) => index !== i));
  }
  const steps = rows.map((row) => row.text.trim()).filter(Boolean);
  const invalid = rows.some(
    (row) => row.text.includes("\n") || row.text.trim().length > 512,
  );
  return (
    <form
      ref={form}
      className="book-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && steps.length && !invalid && !busy)
          save({ title: title.trim(), steps });
      }}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
    >
      <div className="book-body">
        <textarea
          rows={1}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              !e.ctrlKey &&
              !e.metaKey
            ) {
              e.preventDefault();
              form.current
                ?.querySelector<HTMLTextAreaElement>(".step-field textarea")
                ?.focus();
            }
          }}
          autoFocus
          name="title"
          aria-label={t("Title")}
          placeholder={ru ? "Название инструкции" : "Runbook title"}
          value={title}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
          maxLength={512}
          required
        />
        <div className="step-heading">
          {ru ? "Порядок действий" : "Steps"}
          <span>
            {rows.length} / {limit}
          </span>
        </div>
        {rows.map(({ id, text }, i) => {
          const n = i + 1;
          const step = ru ? "шаг " + n : "step " + n;
          return (
            <div className="step-field" key={id}>
              <span>{n}</span>
              <textarea
                rows={1}
                aria-label={ru ? "Шаг " + n : "Step " + n}
                placeholder={
                  ru
                    ? i
                      ? "Следующее действие"
                      : "Что сделать первым?"
                    : i
                      ? "Next action"
                      : "What comes first?"
                }
                value={text}
                onChange={(e) => change(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    insert(i + 1);
                  }
                  if (e.key === "Backspace" && !text && rows.length > 1) {
                    e.preventDefault();
                    remove(i);
                  }
                }}
              />
              {rows.length > 1 && (
                <div className="step-tools">
                  <button
                    type="button"
                    disabled={!i}
                    aria-label={
                      ru
                        ? "Переместить " + step + " вверх"
                        : "Move " + step + " up"
                    }
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={n === rows.length}
                    aria-label={
                      ru
                        ? "Переместить " + step + " вниз"
                        : "Move " + step + " down"
                    }
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("Delete") + " " + step}
                    onClick={() => remove(i)}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {invalid && (
          <p role="alert">
            {ru
              ? "До 20 шагов, каждый до 512 символов."
              : "Up to 20 steps of 512 characters each."}
          </p>
        )}
        {rows.length < limit && (
          <button
            type="button"
            className="step-add"
            onClick={() => insert(rows.length)}
          >
            <Plus size={15} />
            {ru ? "Добавить шаг" : "Add step"}
          </button>
        )}
      </div>
      <footer>
        {standalone && (
          <small>
            {ru ? "Демо · до перезагрузки страницы" : "Demo · resets on reload"}
          </small>
        )}
        <button type="button" onClick={close}>
          {t("Cancel")}
        </button>
        <button
          className="primary"
          disabled={busy || invalid || !title.trim() || !steps.length}
        >
          {t(initial ? "Save changes" : "Create runbook")}
        </button>
      </footer>
    </form>
  );
}
