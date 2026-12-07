import { Dialog } from "@base-ui/react/dialog";
import { ArrowUUpLeftIcon, PauseIcon, PlayIcon, XIcon } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { Box, Button, IconButton, Scrim } from "@/design-system";
import { EditorTourDemo, type TourDemo } from "@/features/outfits/editor-tour-demo";

const CHAPTERS = ["Add", "Swap", "Hide", "Remove"] as const;

type Chapter = (typeof CHAPTERS)[number];

type TourStep = { chapter: Chapter; caption: string; demo: TourDemo };

// From Figma's Help tour frames. Each step shows where the last step's action left the editor, and
// its caption names the next action.
const TOUR_STEPS: TourStep[] = [
  {
    chapter: "Add",
    caption: "Pick a slot to start. Here, top.",
    demo: { top: "none", bottom: "none", picker: null },
  },
  {
    chapter: "Add",
    caption: "Click a piece to put it on.",
    demo: { top: "none", bottom: "none", picker: { card: "top", onTop: false } },
  },
  {
    chapter: "Add",
    caption: "Go back to outfit to see all your slots.",
    demo: { top: "original", bottom: "none", picker: { card: "top", onTop: true } },
  },
  {
    chapter: "Add",
    caption: "Add bottoms the same way.",
    demo: { top: "original", bottom: "none", picker: null },
  },
  {
    chapter: "Add",
    caption: "Click a pair to put them on.",
    demo: { top: "original", bottom: "none", picker: { card: "bottom", onTop: false } },
  },
  {
    chapter: "Add",
    caption: "Back to outfit.",
    demo: { top: "original", bottom: "shown", picker: null },
  },
  {
    chapter: "Swap",
    caption: "Swap opens the picker to try a different piece.",
    demo: { top: "original", bottom: "shown", picker: null },
  },
  {
    chapter: "Swap",
    caption: "Pick another piece and it replaces the old one.",
    demo: { top: "original", bottom: "shown", picker: { card: "top", onTop: true } },
  },
  {
    chapter: "Swap",
    caption: "Back to outfit.",
    demo: { top: "swapped", bottom: "shown", picker: null },
  },
  {
    chapter: "Hide",
    caption: "Hide a piece to see the outfit without it.",
    demo: { top: "swapped", bottom: "shown", picker: null },
  },
  {
    chapter: "Hide",
    caption: "Show brings it right back.",
    demo: { top: "swapped", bottom: "hidden", picker: null },
  },
  {
    chapter: "Remove",
    caption: "Open a slot again to change what's in it.",
    demo: { top: "swapped", bottom: "shown", picker: null },
  },
  {
    chapter: "Remove",
    caption: "Click a checked piece to take it off.",
    demo: { top: "swapped", bottom: "shown", picker: { card: "top", onTop: true } },
  },
];

const STEP_MS = 3000;

// Figma's Help tour frame, and the margin kept around it on a window too small for it.
const TOUR_SIZE = { width: 1017, height: 766 };

const WINDOW_MARGIN = 16;

function fitScale(): number {
  return Math.min(
    1,
    (window.innerWidth - WINDOW_MARGIN * 2) / TOUR_SIZE.width,
    (window.innerHeight - WINDOW_MARGIN * 2) / TOUR_SIZE.height,
  );
}

// The whole tour shrinks on a small window, so its layout stays the one in Figma.
function useFitScale(): number {
  const [scale, setScale] = useState(fitScale);

  useEffect(() => {
    function updateScale() {
      setScale(fitScale());
    }

    window.addEventListener("resize", updateScale);

    return () => window.removeEventListener("resize", updateScale);
  }, []);

  return scale;
}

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
        <Dialog.Backdrop
          render={
            <Scrim className="fixed inset-0 motion-safe:transition-opacity motion-safe:data-[starting-style]:opacity-0 motion-safe:data-[ending-style]:opacity-0" />
          }
        />
        <TourPopup onClose={onClose} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Mounted only while open, so the tour starts over from step 1 each time.
function TourPopup({ onClose }: { onClose: () => void }) {
  const scale = useFitScale();
  const reducedMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(reducedMotion === true);
  const step = TOUR_STEPS[stepIndex];

  // Plays through to the last step and holds there.
  useEffect(() => {
    if (paused || stepIndex === TOUR_STEPS.length - 1) {
      return;
    }

    const timer = setTimeout(() => setStepIndex(stepIndex + 1), STEP_MS);

    return () => clearTimeout(timer);
  }, [paused, stepIndex]);

  return (
    <Dialog.Popup
      // No outline: the popup takes focus when the focused button unmounts, but it isn't a control.
      className="fixed left-1/2 top-1/2 outline-none motion-safe:transition-opacity motion-safe:data-[starting-style]:opacity-0 motion-safe:data-[ending-style]:opacity-0"
      // One transform, so the centering translate isn't scaled along with the tour.
      style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
    >
      <Box className="flex w-help-tour flex-col gap-help-tour bg-card px-help-tour-x pb-help-tour-bottom pt-help-tour-top text-primary shadow-modal">
        <Box className="flex items-start justify-between">
          <Box className="flex flex-col gap-help-tour-tight">
            <Box className="text-label-m uppercase">Quick tour</Box>
            <Dialog.Title className="font-serif text-heading-l">
              How to build your outfit
            </Dialog.Title>
          </Box>
          <IconButton icon={XIcon} label="Close" variant="ghost" size="sm" onClick={onClose} />
        </Box>
        <EditorTourDemo demo={step.demo} />
        <Box className="text-label-m uppercase">{step.caption}</Box>
        <Box className="flex items-end justify-between">
          <Box className="flex gap-help-tour-tight">
            {CHAPTERS.map((chapter) => (
              <Button
                key={chapter}
                label={chapter}
                variant={chapter === step.chapter ? "primary" : "secondary"}
                onClick={() => setStepIndex(chapterStart(chapter))}
              />
            ))}
            <IconButton
              icon={ArrowUUpLeftIcon}
              label={`Replay ${step.chapter}`}
              variant="secondary"
              onClick={() => setStepIndex(chapterStart(step.chapter))}
            />
            <IconButton
              icon={paused ? PlayIcon : PauseIcon}
              label={paused ? "Play" : "Pause"}
              variant="secondary"
              onClick={() => setPaused(!paused)}
            />
          </Box>
          <Box className="flex flex-col items-end gap-sm">
            <Box className="text-label-m text-secondary">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </Box>
            <Button label="Got it" onClick={onClose} />
          </Box>
        </Box>
      </Box>
    </Dialog.Popup>
  );
}
