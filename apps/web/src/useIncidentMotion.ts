import { useLayoutEffect, useRef, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { Incident } from "./core";

function canMove() {
  return (
    !document.documentElement.hasAttribute("data-keyboard") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function positions(list: HTMLElement) {
  const rows = new Map<string, { node: HTMLElement; top: number }>();
  for (const node of list.querySelectorAll<HTMLElement>("[data-motion-key]")) {
    const rect = node.getBoundingClientRect();
    if (rect.height && rect.bottom >= 0 && rect.top <= innerHeight)
      rows.set(node.dataset.motionKey!, { node, top: rect.top });
  }
  return rows;
}

export function useIncidentMotion(incidents: Incident[], filter: string) {
  const groups = useRef<HTMLDivElement>(null);
  const lastClick = useRef<{ x: number; y: number; at: number } | null>(null);
  const pending = useRef<{
    id: string;
    status: string;
    before: ReturnType<typeof positions>;
  } | null>(null);
  const entrance = useRef<Animation | null>(null);

  // The second click can land on a different button, a link or a group heading.
  function guardClick(e: MouseEvent) {
    const last = lastClick.current;
    if (
      last &&
      e.detail &&
      e.timeStamp - last.at < 500 &&
      Math.hypot(e.clientX - last.x, e.clientY - last.y) <= 12
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function beforeAction(e: MouseEvent, incident: Incident) {
    lastClick.current = e.detail
      ? { x: e.clientX, y: e.clientY, at: e.timeStamp }
      : null;
    pending.current =
      e.detail && canMove() && groups.current
        ? {
            id: incident.id,
            status: incident.status,
            before: positions(groups.current),
          }
        : null;
  }

  useLayoutEffect(() => {
    const change = pending.current;
    const list = groups.current;
    if (!change || !list) return;
    pending.current = null;
    if (
      !canMove() ||
      incidents.find((i) => i.id === change.id)?.status === change.status
    )
      return;
    const after = positions(list);
    const easing = getComputedStyle(list).getPropertyValue("--ease-out").trim();
    for (const [key, { node, top }] of after) {
      const old = change.before.get(key);
      if (!old || old.top === top) continue;
      const moved = key === change.id;
      const animation = node.animate(
        [
          {
            transform: "translateY(" + (old.top - top) + "px)",
            opacity: moved ? 0.65 : 1,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 200, easing },
      );
      if (moved) {
        node.classList.add("transferring");
        animation.onfinish = animation.oncancel = () =>
          node.classList.remove("transferring");
      }
    }
  }, [incidents]);

  function choose(
    e: MouseEvent<HTMLButtonElement>,
    next: string,
    set: (value: string) => void,
  ) {
    const list = groups.current!;
    const bar = e.currentTarget.parentElement!;
    const previous = bar.querySelector(".filter-fill")?.getBoundingClientRect();
    const move = e.detail && canMove();
    pending.current = null;
    flushSync(() => set(next));
    for (const group of list.querySelectorAll("details")) {
      if (next === "All" || group.dataset.status === next) group.open = true;
    }
    if (next === filter) return;
    if (!move) {
      entrance.current?.cancel();
      return;
    }
    const easing = getComputedStyle(bar).getPropertyValue("--ease-out").trim();
    const fill = bar.querySelector(".filter-fill");
    if (fill && previous) {
      const rect = fill.getBoundingClientRect();
      if (rect.width && previous.width)
        fill.animate(
          [
            {
              transform: `translate(${previous.left - rect.left}px, ${previous.top - rect.top}px) scaleX(${previous.width / rect.width})`,
            },
            { transform: "none" },
          ],
          { duration: 160, easing },
        );
    }
    if (entrance.current?.playState === "running") return;
    entrance.current = list.animate(
      [
        { opacity: 0.65, transform: "translateY(3px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 150, easing },
    );
  }
  return { groups, guardClick, beforeAction, choose };
}
