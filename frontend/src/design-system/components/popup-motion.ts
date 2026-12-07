// Base UI sets data-starting-style and data-ending-style on a popup for one frame as it opens and
// closes, so a transition on these classes plays the enter and the exit. Reduced motion keeps the
// fade and drops the movement.

/** Menus and suggestion lists: a quick fade and grow from the side they open on. */
export const popoverMotionClasses =
  "origin-[var(--transform-origin)] transition-[opacity,transform] duration-fast data-[ending-style]:duration-instant data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-safe:data-[starting-style]:scale-95 motion-safe:data-[ending-style]:scale-95";

/** A modal's scrim. */
export const scrimMotionClasses =
  "transition-opacity duration-base data-[ending-style]:duration-fast data-[starting-style]:opacity-0 data-[ending-style]:opacity-0";
