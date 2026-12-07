/** How a link to #features scrolls: a smooth glide, or a plain jump for anyone who prefers reduced
 * motion. Callers pass usePrefersReducedMotion, so the link follows the setting if it changes. */
export function featuresScroll(reduceMotion: boolean): ScrollIntoViewOptions {
  return { behavior: reduceMotion ? "auto" : "smooth", block: "start" };
}
