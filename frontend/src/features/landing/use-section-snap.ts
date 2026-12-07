import { useEffect, useRef } from "react";

// How long the page has to sit still before it settles, so trackpad momentum finishes first.
const SETTLE_DELAY_MS = 150;

// Only a section this close to the middle, as a share of the visible height, pulls the page in.
// Halfway between two sections, neither does.
const PULL_RANGE = 0.3;

/**
 * Once scrolling stops near one of the element's children, glides that child to the middle of the
 * screen below the sticky header. CSS scroll snapping fires per wheel tick and feels choppy with a
 * mouse or trackpad, so this waits for the scroll to end instead. Only at lg and up, where the
 * sections sit side by side, and off for anyone who prefers reduced motion.
 */
export function useSectionSnap<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const container = ref.current;
    const wide = window.matchMedia("(min-width: 1024px)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!container) return;

    let timer = 0;

    function settle() {
      if (!container || !wide.matches || reduceMotion.matches) return;

      const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const visibleHeight = window.innerHeight - headerBottom;
      const middle = headerBottom + visibleHeight / 2;

      const offsets = [...container.children].map((section) => {
        const rect = section.getBoundingClientRect();

        return rect.top + rect.height / 2 - middle;
      });

      const nearest = offsets.reduce((best, offset) =>
        Math.abs(offset) < Math.abs(best) ? offset : best,
      );

      if (Math.abs(nearest) < 2 || Math.abs(nearest) > visibleHeight * PULL_RANGE) return;
      window.scrollBy({ top: nearest, behavior: "smooth" });
    }

    function onScroll() {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, SETTLE_DELAY_MS);
    }

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return ref;
}
