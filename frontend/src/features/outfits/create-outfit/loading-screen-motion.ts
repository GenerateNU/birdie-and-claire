import type { Easing, Transition, Variants } from "motion/react";

import { LoadingMotionDistance } from "@/design-system/tokens/layout";

// Figma's Motion frame: three beats a second apart, then a fade out so the loop restarts hidden.
const loopDuration = 3.55;

// One full loop, so a fast request still plays the whole animation and ends on the faded-out frame.
export const loadingScreenMinimumMs = loopDuration * 1000;

const beatDuration = 0.4;

const fadeEase: Easing = [0.5, 0, 0.5, 1];

const { railSettle, railSlides, shirtLift, lastShirtDrop } = LoadingMotionDistance;

const [firstSlide, secondSlide, thirdSlide] = railSlides.map((distance) => `-${distance}`);

function loopTransition(seconds: number[], ease: Easing | Easing[]): Transition {
  return {
    duration: loopDuration,
    repeat: Infinity,
    times: seconds.map((second) => second / loopDuration),
    ease,
  };
}

// The rail is hidden from 3.4s, so its jump back to the start when the loop restarts never shows.
export const railCycle: Variants = {
  still: { opacity: 1, x: 0, y: 0 },
  loop: {
    opacity: [0, 1, 1, 0],
    x: [0, 0, firstSlide, firstSlide, secondSlide, secondSlide, thirdSlide, thirdSlide],
    y: [`-${railSettle}`, 0, 0],
    transition: {
      opacity: loopTransition([0, 0.15, 3.4, 3.55], ["easeIn", "linear", "easeOut"]),
      x: loopTransition(
        [0, 0.6, 1, 1.6, 2, 2.6, 3, 3.55],
        ["linear", "linear", "linear", "easeInOut", "linear", "easeInOut", "linear"],
      ),
      y: loopTransition([0, 0.6, 3.55], "linear"),
    },
  },
};

function shirtLeaves(start: number): Variants {
  const seconds = [0, start, start + beatDuration, loopDuration];

  return {
    still: { opacity: 1, y: 0 },
    loop: {
      opacity: [1, 1, 0, 0],
      y: [0, 0, `-${shirtLift}`, `-${shirtLift}`],
      transition: {
        opacity: loopTransition(seconds, ["linear", fadeEase, "linear"]),
        y: loopTransition(seconds, "linear"),
      },
    },
  };
}

type ShirtArrival = {
  start: number;
  drop: string;
  // When the swing starts, peaks, swings back, and settles.
  wobbleSeconds: number[];
  wobbleDegrees: [number, number];
  wobbleEase: Easing;
};

// Figma's spring overshoots by under a pixel, so the wobble is the only bounce.
function shirtArrives({
  start,
  drop,
  wobbleSeconds,
  wobbleDegrees,
  wobbleEase,
}: ShirtArrival): Variants {
  const seconds = [0, start, start + beatDuration, loopDuration];

  return {
    still: { opacity: 0, y: `-${drop}`, rotate: 0 },
    loop: {
      opacity: [0, 0, 1, 1],
      y: [`-${drop}`, `-${drop}`, 0, 0],
      rotate: [0, 0, ...wobbleDegrees, 0, 0],
      transition: {
        opacity: loopTransition(seconds, ["linear", fadeEase, "linear"]),
        y: loopTransition(seconds, ["linear", "easeOut", "linear"]),
        rotate: loopTransition([0, ...wobbleSeconds, loopDuration], wobbleEase),
      },
    },
  };
}

export const firstShirtLeaves = shirtLeaves(0.6);

export const secondShirtLeaves = shirtLeaves(1.6);

export const thirdShirtLeaves = shirtLeaves(2.6);

export const firstShirtArrives = shirtArrives({
  start: 0.6,
  drop: shirtLift,
  wobbleSeconds: [1, 1.12, 1.26, 1.4],
  wobbleDegrees: [4, -2],
  wobbleEase: "easeInOut",
});

export const secondShirtArrives = shirtArrives({
  start: 1.6,
  drop: shirtLift,
  wobbleSeconds: [2, 2.12, 2.26, 2.4],
  wobbleDegrees: [5, -3],
  wobbleEase: "easeInOut",
});

// Figma starts this wobble while the shirt is still dropping.
export const thirdShirtArrives = shirtArrives({
  start: 2.6,
  drop: lastShirtDrop,
  wobbleSeconds: [2.8, 3, 3.15, 3.325],
  wobbleDegrees: [6, -2],
  wobbleEase: fadeEase,
});

export const firstLineCycle: Variants = {
  still: { opacity: 1 },
  loop: {
    opacity: [0, 1, 1, 0, 0],
    transition: {
      opacity: loopTransition([0, 0.15, 0.9, 1.2, 3.55], ["easeIn", "linear", fadeEase, "linear"]),
    },
  },
};

export const secondLineCycle: Variants = {
  still: { opacity: 0 },
  loop: {
    opacity: [0, 0, 1, 1, 0, 0],
    transition: {
      opacity: loopTransition(
        [0, 0.9, 1.2, 2, 2.3, 3.55],
        ["linear", fadeEase, "linear", fadeEase, "linear"],
      ),
    },
  },
};

export const thirdLineCycle: Variants = {
  still: { opacity: 0 },
  loop: {
    opacity: [0, 0, 1, 1, 0],
    transition: {
      opacity: loopTransition([0, 2, 2.3, 3.4, 3.55], ["linear", fadeEase, "linear", "easeOut"]),
    },
  },
};
