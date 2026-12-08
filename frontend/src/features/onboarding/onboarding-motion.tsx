import { motion, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

import { Box } from "@/design-system";

// Timings and curves from the Playground prototype for these screens.
const settle = [0.22, 1, 0.36, 1] as const;

const standard = [0.4, 0, 0.2, 1] as const;

const accelerate = [0.4, 0, 1, 1] as const;

/** The gap between parts rising in, in seconds. */
export const riseStagger = 0.15;

type RiseTiming = { delay: number; duration: number };

function riseFromBlur(blur: string): Variants {
  return {
    hidden: { opacity: 0, y: 16, filter: `blur(${blur})` },
    shown: ({ delay, duration }: RiseTiming) => ({
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: { delay, duration, ease: settle },
    }),
  };
}

const rise = riseFromBlur("4px");

const intro = riseFromBlur("6px");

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
  shown: { opacity: 1, scale: 1, transition: { duration: 0.8, delay: 0.2, ease: settle } },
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

const MotionBox = motion.create(Box);

type OnboardingRiseProps = {
  delay: number;
  duration: number;
  /** A heavier blur, for Explore's lines and a preference title after the first. */
  intro?: boolean;
  /** Shows the part in place, as Welcome's card does when Back returns to it. */
  still?: boolean;
  className?: string;
  children: ReactNode;
};

/** Fades a part up into place once it mounts. */
export function OnboardingRise({
  delay,
  duration,
  intro: heavyBlur = false,
  still = false,
  className,
  children,
}: OnboardingRiseProps) {
  const reducedMotion = useReducedMotion();

  return (
    <MotionBox
      className={className}
      variants={heavyBlur ? intro : rise}
      custom={{ delay, duration }}
      initial={reducedMotion || still ? false : "hidden"}
      animate="shown"
    >
      {children}
    </MotionBox>
  );
}
