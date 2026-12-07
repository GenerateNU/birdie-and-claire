import { useLayoutEffect, useRef, type ReactNode } from "react";

import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

type ScreenTransitionProps = {
  /** Which screen this is. A new key fades the new screen in, scrolls to the top, and, when the
   * focused control left with the old screen, moves focus to the new screen's heading. */
  screenKey: string;
  /** Layout for the wrapper, such as `flex flex-1 flex-col` inside a flex column. */
  className?: string;
  children: ReactNode;
};

/** Swaps the screens of a multi-step flow that stays on one route. */
export function ScreenTransition({ screenKey, className, children }: ScreenTransitionProps) {
  const screenRef = useRef<HTMLDivElement>(null);
  const shownKey = useRef(screenKey);

  useLayoutEffect(() => {
    if (shownKey.current === screenKey) {
      return;
    }

    shownKey.current = screenKey;
    window.scrollTo({ top: 0 });

    // Focus stays put when it is still on something, like a canvas garment that opened a panel.
    if (document.activeElement !== null && document.activeElement !== document.body) {
      return;
    }

    const heading = screenRef.current?.querySelector<HTMLElement>("h1, h2");

    if (heading) {
      // Reachable for focus but not a control, so it doesn't get a focus outline.
      heading.tabIndex = -1;
      heading.classList.add("outline-none");
      heading.focus({ preventScroll: true });
    }
  }, [screenKey]);

  return (
    <Box
      key={screenKey}
      ref={screenRef}
      className={joinClasses("animate-fade-in motion-safe:animate-rise-in", className)}
    >
      {children}
    </Box>
  );
}
