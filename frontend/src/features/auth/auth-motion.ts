import type { Transition, Variants } from "motion/react";

// From the Playground prototype's login and sign-up screens.
const settle = [0.22, 1, 0.36, 1] as const;

/** The gap between parts rising in, in seconds. */
export const authStagger = 0.09;

/** A part fades up 14px out of a blur. `custom` is its delay in seconds. */
export const authRise: Variants = {
  hidden: { opacity: 0, y: 14, filter: "blur(4px)" },
  shown: (delay: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.8, ease: settle, delay },
  }),
};

export const authCardResize: Transition = { duration: 0.7, ease: settle };

/** The old step lifts away before the next step rises in. */
export const authStepLeave = {
  opacity: 0,
  y: -6,
  transition: { duration: 0.25, ease: "easeInOut" },
} as const;
