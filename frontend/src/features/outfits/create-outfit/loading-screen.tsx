import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import beigeLongSleeve from "@/design-system/assets/loading/beige-long-sleeve.png";
import creamTee from "@/design-system/assets/loading/cream-tee.png";
import navyTank from "@/design-system/assets/loading/navy-tank.png";
import oliveTank from "@/design-system/assets/loading/olive-tank.png";
import rack from "@/design-system/assets/loading/rack.png";
import sageLongSleeve from "@/design-system/assets/loading/sage-long-sleeve.png";
import whiteTop from "@/design-system/assets/loading/white-top.png";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { Box, Button, PageHeader } from "@/design-system";
import {
  firstShirtArrives,
  firstShirtLeaves,
  railCycle,
  secondShirtArrives,
  secondShirtLeaves,
  thirdShirtArrives,
  thirdShirtLeaves,
} from "@/features/outfits/create-outfit/loading-screen-motion";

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

const phrases = [
  "Mixing and matching…",
  "Finding your fit…",
  "Sliding hangers around…",
  "Pulling from the rack…",
  "Pairing up colors…",
  "Trying on a few looks…",
  "Checking the mirror…",
  "Finishing touches…",
];

// A phrase comes back only after this many others, so none repeats on screen or right after.
const PHRASE_GAP = 4;

// How long each phrase stays up, fades included. One per hanger beat read as too fast.
const PHRASE_MS = 2400;

const phraseFade = { duration: 0.3, ease: "easeInOut" } as const;

/** Fetches the rack and shirt drawings ahead of time, since they only load once the screen mounts. */
export function preloadLoadingScreenImages() {
  for (const src of new Set([rack, ...shirts.map((shirt) => shirt.src)])) {
    new Image().src = src;
  }
}

type LoadingScreenProps = {
  onBack: () => void;
  occasion: string;
};

export function LoadingScreen({ occasion, onBack }: LoadingScreenProps) {
  const railPhase = useReducedMotion() ? "still" : "loop";

  return (
    <Box className="flex min-h-screen flex-col">
      <PageHeader
        title={occasion}
        logoTo="/"
        actions={null}
        leadingAction={
          <Button label="Back" variant="ghost" leadingIcon={ArrowLeftIcon} onClick={onBack} />
        }
      />
      <Box
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-loading-lines"
      >
        <span className="sr-only">Styling your outfit…</span>
        {/* One fixed cell the rack's size, so the rack is what centers and the rail hangs past it. */}
        <Box
          aria-hidden="true"
          className="grid h-loading-rack w-loading-rack grid-cols-1 grid-rows-1"
        >
          <img src={rack} alt="" className="col-start-1 row-start-1 size-full" />
          <MotionBox
            initial="still"
            animate={railPhase}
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
        <LoadingLines />
      </Box>
    </Box>
  );
}

/** The line under the rack: a random phrase every few seconds, so the wait doesn't read the same
 * few lines in the same order. */
function LoadingLines() {
  const recentPhrases = useRef<string[]>([]);

  function drawPhrase() {
    const fresh = phrases.filter((phrase) => !recentPhrases.current.includes(phrase));
    const phrase = fresh[Math.floor(Math.random() * fresh.length)];
    recentPhrases.current = [...recentPhrases.current, phrase].slice(-PHRASE_GAP);

    return phrase;
  }

  const [phrase, setPhrase] = useState(drawPhrase);

  useEffect(() => {
    const timer = setInterval(() => setPhrase(drawPhrase()), PHRASE_MS);

    return () => clearInterval(timer);
  }, []);

  return (
    <Box aria-hidden="true" className="grid justify-items-center">
      {/* Waits for the old phrase to fade out before the new one fades in. */}
      <AnimatePresence mode="wait">
        <MotionBox
          key={phrase}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={phraseFade}
          className="whitespace-nowrap font-serif text-loading-message text-primary"
        >
          {phrase}
        </MotionBox>
      </AnimatePresence>
    </Box>
  );
}
