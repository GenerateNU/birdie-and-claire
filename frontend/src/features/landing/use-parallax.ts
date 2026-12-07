import { useLayoutEffect, useRef } from "react";

type ParallaxOptions = {
  // How far the element drifts per pixel its center sits from the viewport's center.
  strength: number;
  // The furthest it drifts either way, in px.
  maxShift: number;
  // Scales the element up so the drift never shows its edges, as on the hero photo.
  scale?: number;
};

/** Drifts an element vertically as the page scrolls. Off for anyone who prefers reduced motion. */
export function useParallax<T extends HTMLElement>({
  strength,
  maxShift,
  scale = 1,
}: ParallaxOptions) {
  const ref = useRef<T>(null);

  // A layout effect, so the first paint already has the scale and drift rather than snapping to them.
  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    // The drift last applied. The hook is the only thing that sets this element's transform.
    let currentShift = 0;

    function update() {
      frame = 0;

      if (!element) return;
      const rect = element.getBoundingClientRect();
      // The rect includes the current transform, so undo it to measure from where the element sits.
      const center = rect.top - currentShift + rect.height / 2;
      const shift = (window.innerHeight / 2 - center) * strength;
      currentShift = Math.max(-maxShift, Math.min(maxShift, shift));
      element.style.transform = `translate3d(0, ${currentShift}px, 0) scale(${scale})`;
    }

    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(update);
    }

    function start() {
      update();
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
    }

    // Also how a rerun starts again from no drift, without inheriting this run's transform.
    function stop() {
      if (!element) return;
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      currentShift = 0;
      element.style.transform = "";
    }

    // The setting can change while the page is open, so follow it rather than reading it once.
    function followPreference() {
      if (reduceMotion.matches) stop();
      else start();
    }

    if (!reduceMotion.matches) start();
    reduceMotion.addEventListener("change", followPreference);

    return () => {
      reduceMotion.removeEventListener("change", followPreference);
      stop();
    };
  }, [strength, maxShift, scale]);

  return ref;
}
