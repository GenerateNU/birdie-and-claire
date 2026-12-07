import { motion } from "motion/react";

import beigeLongSleeve from "@/design-system/assets/loading/beige-long-sleeve.png";
import creamTee from "@/design-system/assets/loading/cream-tee.png";
import navyTank from "@/design-system/assets/loading/navy-tank.png";
import oliveTank from "@/design-system/assets/loading/olive-tank.png";
import rack from "@/design-system/assets/loading/rack.png";
import sageLongSleeve from "@/design-system/assets/loading/sage-long-sleeve.png";
import whiteTop from "@/design-system/assets/loading/white-top.png";
import { Box, PageHeader } from "@/design-system";
import {
  firstLineCycle,
  firstShirtArrives,
  firstShirtLeaves,
  railCycle,
  secondLineCycle,
  secondShirtArrives,
  secondShirtLeaves,
  thirdLineCycle,
  thirdShirtArrives,
  thirdShirtLeaves,
} from "@/features/outfits/create-outfit/loading-screen-motion";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const MotionBox = motion.create(Box);

// Back to front, as Figma stacks them. Shirt 7 reuses shirt 1's drawing.
const shirts = [
  {
    src: navyTank,
    className: "ml-loading-shirt-7-x mt-loading-shirt-7-y w-loading-shirt-7 h-loading-shirt-7",
    variants: thirdShirtArrives,
  },
  {
    src: creamTee,
    className: "ml-loading-shirt-6-x mt-loading-shirt-6-y w-loading-shirt-6 h-loading-shirt-6",
    variants: secondShirtArrives,
  },
  {
    src: sageLongSleeve,
    className: "ml-loading-shirt-5-x mt-loading-shirt-5-y w-loading-shirt-5 h-loading-shirt-5",
    variants: firstShirtArrives,
  },
  {
    src: oliveTank,
    className: "ml-loading-shirt-4-x mt-loading-shirt-4-y w-loading-shirt-4 h-loading-shirt-4",
    variants: undefined,
  },
  {
    src: beigeLongSleeve,
    className: "ml-loading-shirt-3-x mt-loading-shirt-3-y w-loading-shirt-3 h-loading-shirt-3",
    variants: thirdShirtLeaves,
  },
  {
    src: whiteTop,
    className: "ml-loading-shirt-2-x mt-loading-shirt-2-y w-loading-shirt-2 h-loading-shirt-2",
    variants: secondShirtLeaves,
  },
  {
    src: navyTank,
    className: "ml-loading-shirt-1-x mt-loading-shirt-1-y w-loading-shirt-1 h-loading-shirt-1",
    variants: firstShirtLeaves,
  },
];

const lines = [
  { text: "Mixing and matching…", variants: firstLineCycle },
  { text: "Finding your fit…", variants: secondLineCycle },
  { text: "Sliding hangers around…", variants: thirdLineCycle },
];

/** Fetches the rack and shirt drawings ahead of time, since they only load once the screen mounts. */
export function preloadLoadingScreenImages() {
  for (const src of new Set([rack, ...shirts.map((shirt) => shirt.src)])) {
    new Image().src = src;
  }
}

type LoadingScreenProps = {
  occasion: string;
};

export function LoadingScreen({ occasion }: LoadingScreenProps) {
  // MotionConfig's reducedMotion only drops transforms, and the fades would keep looping.
  const phase = usePrefersReducedMotion() ? "still" : "loop";

  return (
    <Box className="flex min-h-dvh flex-col">
      <PageHeader title={occasion} logoTo="/" actions={null} />
      <MotionBox
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-loading-lines"
        initial={phase}
        animate={phase}
      >
        <span className="sr-only">Styling your outfit…</span>
        {/* One fixed cell the rack's size, so the rack is what centers and the rail hangs past it. */}
        <Box
          aria-hidden="true"
          // The rack and its rail are wider than a phone, so they shrink as one there.
          className="grid h-loading-rack w-loading-rack grid-cols-1 grid-rows-1 max-sm:scale-75"
        >
          <img src={rack} alt="" className="col-start-1 row-start-1 size-full" />
          <MotionBox
            variants={railCycle}
            className="col-start-1 row-start-1 ml-loading-rail mt-xxs grid self-start justify-self-start"
          >
            {shirts.map((shirt) => (
              <MotionBox
                key={shirt.className}
                variants={shirt.variants}
                // Animated shirts paint above static ones, so positioning all of them keeps DOM order.
                className={`relative col-start-1 row-start-1 self-start justify-self-start ${shirt.className}`}
              >
                <img src={shirt.src} alt="" className="size-full" />
              </MotionBox>
            ))}
          </MotionBox>
        </Box>
        <Box aria-hidden="true" className="grid justify-items-center px-md text-center">
          {lines.map((line) => (
            <MotionBox
              key={line.text}
              variants={line.variants}
              className="col-start-1 row-start-1 font-serif text-loading-message text-primary max-sm:text-heading-m sm:whitespace-nowrap"
            >
              {line.text}
            </MotionBox>
          ))}
        </Box>
      </MotionBox>
    </Box>
  );
}
