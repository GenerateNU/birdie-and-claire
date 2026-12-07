import { useCallback } from "react";

import { Spinner } from "@/design-system/components/status/spinner";
import { Box } from "@/design-system/primitives/box";

type LoadMoreSentinelProps = {
  onVisible: () => void;
  /** "li" inside a list, "div" anywhere else. */
  as: "li" | "div";
  /** Shows a spinner in the row while the next page loads. */
  loading?: boolean;
  /** Starts loading this far before the row scrolls into view. rootMargin takes px or %, not rem. */
  loadAhead?: string;
};

/** A row that calls onVisible when it scrolls into view. Render it after the last item. */
export function LoadMoreSentinel({
  onVisible,
  as,
  loading = false,
  loadAhead,
}: LoadMoreSentinelProps) {
  // A new onVisible re-observes, and an observer fires at once for a row already in view, so a list
  // too short to scroll keeps loading.
  const observe = useCallback(
    (sentinel: Element | null) => {
      if (!sentinel) {
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            onVisible();
          }
        },
        { rootMargin: loadAhead },
      );

      observer.observe(sentinel);

      return () => observer.disconnect();
    },
    [onVisible, loadAhead],
  );

  const classes = `col-span-full flex justify-center text-primary ${loading ? "py-md" : "h-px"}`;
  const spinner = loading && <Spinner label="Loading more" />;

  if (as === "li") {
    return (
      <li ref={observe} className={classes}>
        {spinner}
      </li>
    );
  }

  return (
    <Box ref={observe} className={classes}>
      {spinner}
    </Box>
  );
}
