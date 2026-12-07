import { useRouterState } from "@tanstack/react-router";
import { useAnimate } from "motion/react";
import { useEffect, useRef } from "react";

import { MotionDuration } from "@/design-system/tokens/motion";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/** Fades a page's content in, with a small rise, each time the path changes. Put the returned ref
 * on the content beside the sidebar, so the sidebar itself holds still. */
export function usePageFade<T extends HTMLElement>() {
  const pathname = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });

  const previousPathname = useRef(pathname);
  const [scope, animate] = useAnimate<T>();
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (pathname === previousPathname.current) {
      return;
    }

    previousPathname.current = pathname;

    if (scope.current === null) {
      return;
    }

    const animation = animate(
      scope.current,
      reducedMotion ? { opacity: [0, 1] } : { opacity: [0, 1], y: [4, 0] },
      { duration: MotionDuration.base / 1000 },
    );

    return () => animation.complete();
  }, [animate, pathname, reducedMotion, scope]);

  return scope;
}
