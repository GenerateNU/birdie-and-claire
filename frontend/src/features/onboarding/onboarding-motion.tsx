import type { Variants } from "motion/react";

// Timings and curves from the Playground prototype for these screens.
const settle = [0.22, 1, 0.36, 1] as const;

const standard = [0.4, 0, 0.2, 1] as const;

const accelerate = [0.4, 0, 1, 1] as const;

/** A whole screen fading in under its rising parts. */
export const screenFade: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 1.2, ease: "easeInOut" } },
};

/** The screen left behind fades out over the next one. */
export const ghostLeave = {
  opacity: 0,
  pointerEvents: "none",
  transition: { duration: 1, ease: standard },
} as const;

/** Welcome's photos zoom as Start leaves, and zoom back in when Back returns. */
export const welcomePhotosMotion: Variants = {
  away: { opacity: 0, scale: 1.06 },
  shown: { opacity: 1, scale: 1, transition: { duration: 1.2, ease: settle } },
  leave: { scale: 1.06, transition: { duration: 1.2, ease: settle } },
};

/** Welcome's card shrinks away as Start leaves, and back in when Back returns. */
export const welcomeCardMotion: Variants = {
  away: { opacity: 0, scale: 0.98 },
  shown: { opacity: 1, scale: 1, transition: { duration: 0.8, ease: settle } },
  leave: { opacity: 0, scale: 0.98, transition: { duration: 0.6, ease: accelerate } },
};

/** The owned-items photo strip crossfades between its two photos. */
export const stripPhotoMotion: Variants = {
  on: { opacity: 1, scale: 1, transition: { duration: 1.4, ease: standard } },
  off: { opacity: 0, scale: 1.06, transition: { duration: 1.4, ease: standard } },
};

/** An owned-items question fades out before the next one rises in. */
export const questionLeave = {
  opacity: 0,
  transition: { duration: 0.5, ease: "easeInOut" },
} as const;
