import type { Transition } from "motion/react";

// From the Playground prototype's login and sign-up screens.
const settle = [0.22, 1, 0.36, 1] as const;

export const authCardResize: Transition = { duration: 0.7, ease: settle };

/** The old step lifts away before the next step rises in. */
export const authStepLeave = {
  opacity: 0,
  y: -6,
  transition: { duration: 0.25, ease: "easeInOut" },
} as const;
