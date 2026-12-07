import { useMediaQuery } from "@/lib/use-media-query";

/** Whether the reader asked for reduced motion, kept up to date if they change it while the page is
 * open. Motion's own useReducedMotion reads it only once. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
