import { Dialog } from "@base-ui/react/dialog";
import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
  PauseIcon,
  PlayIcon,
  XIcon,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

import { Box, Button, IconButton, Scrim, scrimMotionClasses, Text } from "@/design-system";
import { MotionDuration, MotionEasing } from "@/design-system/tokens/motion";
import { EditorTourDemo, type TourClick, type TourDemo } from "@/features/outfits/editor-tour-demo";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const CHAPTERS = ["Add", "Swap", "Hide", "Remove"] as const;

type Chapter = (typeof CHAPTERS)[number];

type TourStep = { chapter: Chapter; caption: string; demo: TourDemo; click: TourClick };

// From Figma's Help tour frames. Each step shows where the last step's action left the editor, and
// its caption names the next action, which the cursor clicks.
const TOUR_STEPS: TourStep[] = [
  {
    chapter: "Add",
    caption: "Pick a slot to start. Here, top.",
    demo: { top: "none", bottom: "none", picker: null },
    click: { label: "Add Top" },
  },
  {
    chapter: "Add",
    caption: "Click a piece to put it on.",
    demo: { top: "none", bottom: "none", picker: { card: "top", onSpot: false } },
    click: { piece: "top" },
  },
  {
    chapter: "Add",
    caption: "Go back to outfit to see all your slots.",
    demo: { top: "original", bottom: "none", picker: { card: "top", onSpot: true } },
    click: { label: "Outfit" },
  },
  {
    chapter: "Add",
    caption: "Add bottoms the same way.",
    demo: { top: "original", bottom: "none", picker: null },
    click: { label: "Add Bottoms" },
  },
  {
    chapter: "Add",
    caption: "Click a pair to put them on.",
    demo: { top: "original", bottom: "none", picker: { card: "bottom", onSpot: false } },
    click: { piece: "bottom" },
  },
  {
    chapter: "Add",
    caption: "Back to outfit.",
    demo: { top: "original", bottom: "shown", picker: { card: "bottom", onSpot: true } },
    click: { label: "Outfit" },
  },
  {
    chapter: "Swap",
    caption: "Swap opens the picker to try a different piece.",
    demo: { top: "original", bottom: "shown", picker: null },
    click: { action: "Swap", piece: "top" },
  },
  {
    chapter: "Swap",
    caption: "Pick another piece and it replaces the old one.",
    demo: { top: "original", bottom: "shown", picker: { card: "top", onSpot: true } },
    click: { piece: "otherTop" },
  },
  {
    chapter: "Swap",
    caption: "Back to outfit.",
    demo: { top: "swapped", bottom: "shown", picker: { card: "top", onSpot: true } },
    click: { label: "Outfit" },
  },
  {
    chapter: "Hide",
    caption: "Hide a piece to see the outfit without it.",
    demo: { top: "swapped", bottom: "shown", picker: null },
    click: { action: "Hide", piece: "bottom" },
  },
  {
    chapter: "Hide",
    caption: "Show brings it right back.",
    demo: { top: "swapped", bottom: "hidden", picker: null },
    click: { action: "Show", piece: "bottom" },
  },
  {
    chapter: "Remove",
    caption: "Open a slot again to change what's in it.",
    demo: { top: "swapped", bottom: "shown", picker: null },
    click: { action: "Swap", piece: "otherTop" },
  },
  {
    chapter: "Remove",
    caption: "Click a checked piece to take it off.",
    demo: { top: "swapped", bottom: "shown", picker: { card: "top", onSpot: true } },
    click: { piece: "otherTop" },
  },
];

const STEP_MS = 3000;

// How long before a step ends the cursor clicks, so the click lands just before the demo changes.
const CLICK_LEAD_MS = 800;

function chapterStart(chapter: Chapter): number {
  return TOUR_STEPS.findIndex((step) => step.chapter === chapter);
}

type EditorTourProps = {
  open: boolean;
  onClose: () => void;
};

/** A quick tour of the outfit editor that plays a scaled-down demo of it, step by step. */
export function EditorTour({ open, onClose }: EditorTourProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop render={<Scrim className={`fixed inset-0 ${scrimMotionClasses}`} />} />
        <TourPopup onClose={onClose} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Mounted only while open, so the tour starts over from step 1 each time.
function TourPopup({ onClose }: { onClose: () => void }) {
  const reducedMotion = usePrefersReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(reducedMotion);
  // Bumped by Replay and the chapter buttons, so starting the step already showing still restarts it.
  const [playCount, setPlayCount] = useState(0);
  const [clickedStep, setClickedStep] = useState<number | null>(null);
  const step = TOUR_STEPS[stepIndex];
  const lastStep = TOUR_STEPS.length - 1;

  // Plays through to the last step, clicks there once, and holds.
  useEffect(() => {
    if (paused) {
      return;
    }

    const clickTimer = setTimeout(() => setClickedStep(stepIndex), STEP_MS - CLICK_LEAD_MS);

    const nextTimer =
      stepIndex === lastStep ? undefined : setTimeout(() => setStepIndex(stepIndex + 1), STEP_MS);

    return () => {
      clearTimeout(clickTimer);
      clearTimeout(nextTimer);
    };
  }, [paused, stepIndex, lastStep, playCount]);

  // Turning reduced motion on mid-tour stops the autoplay too.
  useEffect(() => {
    if (reducedMotion) {
      setPaused(true);
    }
  }, [reducedMotion]);

  // A step the user picks holds still, so they can read it.
  function stepTo(index: number) {
    setPaused(true);
    setStepIndex(index);
  }

  // Replay and the chapter buttons play from the chapter's first step.
  function playFrom(index: number) {
    setStepIndex(index);
    setClickedStep(null);
    setPlayCount((count) => count + 1);
    setPaused(reducedMotion);
  }

  const finished = stepIndex === lastStep && clickedStep === lastStep;

  return (
    <Dialog.Popup
      // No outline: the popup takes focus when the focused button unmounts, but it isn't a control.
      // On a small window only the demo shrinks, so the caption and controls keep their size.
      className="fixed left-1/2 top-1/2 max-h-[calc(100dvh-theme(spacing.md)*2)] w-[min(theme(width.help-tour),calc(100vw-theme(spacing.md)*2))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto outline-none transition-[opacity,transform] duration-slow data-[ending-style]:duration-fast data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 motion-safe:data-[starting-style]:scale-press motion-safe:data-[ending-style]:scale-press"
    >
      <Box className="flex w-full flex-col gap-help-tour bg-card px-md pb-help-tour-bottom pt-help-tour-top text-primary shadow-modal md:px-help-tour-x">
        <Box className="flex items-start justify-between">
          <Box className="flex flex-col gap-help-tour-tight">
            <Text variant="label-m">Quick tour</Text>
            <Dialog.Title
              render={<Text variant="heading-l" as="h2" className="max-md:text-heading-m" />}
            >
              How to build your outfit
            </Dialog.Title>
          </Box>
          <IconButton icon={XIcon} label="Close" variant="ghost" size="sm" onClick={onClose} />
        </Box>
        <EditorTourDemo
          demo={step.demo}
          click={step.click}
          clicking={clickedStep === stepIndex && !reducedMotion}
        />
        {/* A step the user picks is read out. Autoplay steps aren't, so they don't talk over the
            reader. */}
        <Box aria-live="polite" className="sr-only">
          {paused ? `Step ${stepIndex + 1} of ${TOUR_STEPS.length}: ${step.caption}` : ""}
        </Box>
        {/* One grid cell, so the old caption fades out over the new one instead of beside it. A
            line's height is kept, so a one-line caption doesn't pull the controls up. */}
        <Box aria-hidden="true" className="grid min-h-xxl">
          <AnimatePresence initial={false}>
            <motion.p
              key={stepIndex}
              className="col-start-1 row-start-1 text-label-m uppercase"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reducedMotion ? 0 : MotionDuration.slow / 1000,
                ease: MotionEasing,
              }}
            >
              {step.caption}
            </motion.p>
          </AnimatePresence>
        </Box>
        {/* Fills over each step's time, so the next step doesn't arrive unannounced. */}
        <Box aria-hidden="true" className="h-xxxs w-full bg-surface">
          {!paused && !finished && (
            <Box
              key={`${stepIndex}-${playCount}`}
              className="h-full origin-left bg-primary"
              style={{ animation: `grow-x ${STEP_MS}ms linear both` }}
            />
          )}
        </Box>
        <Box className="flex flex-wrap items-end justify-between gap-md">
          <Box className="flex flex-wrap gap-help-tour-tight">
            {CHAPTERS.map((chapter) => (
              <Button
                key={chapter}
                label={chapter}
                // The fill marks the current chapter, so its name says so too.
                accessibleLabel={
                  chapter === step.chapter ? `${chapter}, current chapter` : undefined
                }
                variant={chapter === step.chapter ? "primary" : "secondary"}
                onClick={() => playFrom(chapterStart(chapter))}
              />
            ))}
            <IconButton
              icon={ArrowUUpLeftIcon}
              label={`Replay ${step.chapter}`}
              variant="secondary"
              onClick={() => playFrom(chapterStart(step.chapter))}
            />
            <IconButton
              icon={paused || finished ? PlayIcon : PauseIcon}
              label={finished ? "Play the tour again" : paused ? "Play" : "Pause"}
              variant="secondary"
              onClick={() => (finished ? playFrom(0) : setPaused(!paused))}
            />
          </Box>
          <Box className="flex flex-col items-end gap-sm">
            <Box className="flex items-center gap-xs">
              <IconButton
                icon={CaretLeftIcon}
                label="Previous step"
                variant="ghost"
                size="sm"
                disabled={stepIndex === 0}
                // Stays focusable at the ends, so pressing it there doesn't drop keyboard focus.
                focusableWhenDisabled
                onClick={() => stepTo(stepIndex - 1)}
              />
              <Text variant="label-m" className="normal-case text-secondary">
                {stepIndex + 1} / {TOUR_STEPS.length}
              </Text>
              <IconButton
                icon={CaretRightIcon}
                label="Next step"
                variant="ghost"
                size="sm"
                disabled={stepIndex === lastStep}
                focusableWhenDisabled
                onClick={() => stepTo(stepIndex + 1)}
              />
            </Box>
            <Button label="Got it" onClick={onClose} />
          </Box>
        </Box>
      </Box>
    </Dialog.Popup>
  );
}
