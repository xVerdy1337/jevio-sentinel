import { useLayoutEffect, useRef } from "react";

// Only animate a change of view. Polling and chart cursor updates keep the same key.
export function useContentTransition<T extends Element>(
  key: string,
  kind: "page" | "plot",
) {
  const ref = useRef<T>(null);
  const previous = useRef(key);
  const active = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const cancel = () => active.current?.cancel();
    reduced.addEventListener("change", cancel);
    return () => {
      reduced.removeEventListener("change", cancel);
      cancel();
    };
  }, []);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    const node = ref.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !node ||
      reduced.matches ||
      document.documentElement.hasAttribute("data-keyboard")
    ) {
      active.current?.cancel();
      return;
    }
    // A rapid second selection replaces the content inside the ongoing entrance.
    if (active.current?.playState === "running") return;
    active.current = node.animate(
      kind === "page"
        ? [
            { opacity: 0.55, transform: "translateY(4px)" },
            { opacity: 1, transform: "none" },
          ]
        : [
            { opacity: 0.65, clipPath: "inset(-4px -4px -4px 12%)" },
            { opacity: 1, clipPath: "inset(-4px)" },
          ],
      {
        duration: kind === "page" ? 180 : 160,
        easing: getComputedStyle(node).getPropertyValue("--ease-out").trim(),
      },
    );
  }, [key, kind]);
  return ref;
}
