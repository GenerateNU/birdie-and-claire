/**
 * How a link to #features scrolls: a smooth glide, or a plain jump for anyone who prefers reduced
 * motion. Read at render, so it follows the setting if it changes.
 */
export function featuresScroll(): ScrollIntoViewOptions {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return { behavior: reduceMotion ? "auto" : "smooth", block: "start" };
}
