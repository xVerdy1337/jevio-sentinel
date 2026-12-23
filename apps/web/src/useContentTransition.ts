import { useLayoutEffect, useRef } from "react";

// Only animate a change of view. Polling and chart cursor updates keep the same key.
export function useContentTransition<T extends HTMLElement>(
  key: string,
  kind: "page" | "plot",
) {
  const ref = useRef<T>(null);
  const previous = useRef(key);
  useLayoutEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    const node = ref.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !node ||
      reduced.matches ||
      document.documentElement.hasAttribute("data-keyboard")
    )
      return;
    const animation = node.animate(
      kind === "page"
        ? [
            { opacity: 0.55, transform: "translateY(4px)" },
            { opacity: 1, transform: "none" },
          ]
        : [{ opacity: 0.3 }, { opacity: 1 }],
      {
        duration: kind === "page" ? 180 : 160,
        easing: getComputedStyle(node).getPropertyValue("--ease-out").trim(),
      },
    );
    const cancel = () => animation.cancel();
    reduced.addEventListener("change", cancel);
    return () => {
      reduced.removeEventListener("change", cancel);
      cancel();
    };
  }, [key, kind]);
  return ref;
}
