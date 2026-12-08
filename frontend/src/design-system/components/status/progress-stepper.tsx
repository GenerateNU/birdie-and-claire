import { CheckIcon } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { Box } from "@/design-system/primitives/box";

type StepState = "done" | "current" | "upcoming";

function stepState(index: number, currentIndex: number): StepState {
  if (index < currentIndex) {
    return "done";
  }

  return index === currentIndex ? "current" : "upcoming";
}

const markerClasses = {
  done: "border border-primary bg-primary text-inverse",
  current: "border-medium border-primary bg-card",
  upcoming: "border border-control bg-card",
} as const;

// From the Playground prototype: the line fills over 0.8s after a short beat, and the markers change
// once it lands.
const LINE_DELAY_MS = 600;

const MARKER_DELAY_MS = 1400;

const lineFill = { duration: 0.8, ease: [0.65, 0, 0.35, 1] } as const;

const markerFadeClasses = "motion-safe:transition-[transform,opacity] motion-safe:duration-500";

const MotionBox = motion.create(Box);

type StepProps = {
  label: string;
  state: StepState;
  /** The line to the next step, filled once this step is done. The last step has none. */
  line: "filled" | "empty" | null;
  /** Lets the step narrow, shortening its line, when the stepper is wider than its space. */
  shrinks: boolean;
};

function Step({ label, state, line, shrinks }: StepProps) {
  return (
    <li
      aria-current={state === "current" ? "step" : undefined}
      className={`flex flex-col gap-xs ${shrinks ? "" : "shrink-0"} ${line === null ? "" : "w-step"}`}
    >
      <Box className="flex items-center gap-xs">
        <Box
          className={`${markerClasses[state]} relative flex size-control shrink-0 items-center justify-center rounded-full motion-safe:transition-colors motion-safe:duration-500`}
        >
          <Box
            className={`absolute flex ${markerFadeClasses} ${state === "done" ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
          >
            <CheckIcon size={12} aria-hidden="true" />
          </Box>
          <Box
            className={`absolute size-xs rounded-full bg-primary ${markerFadeClasses} ${state === "current" ? "scale-100" : "scale-0"}`}
          />
        </Box>
        {line !== null && (
          <Box className="relative flex-1">
            <Box className="border-t-medium" />
            <MotionBox
              className="absolute inset-y-0 left-0 border-t-medium border-primary"
              initial={false}
              animate={{ width: line === "filled" ? "100%" : "0%" }}
              transition={lineFill}
            />
          </Box>
        )}
      </Box>
      {/* Centered on the marker, so a label wider than it reaches past both sides, as in Figma. */}
      <Box className="flex w-control justify-center">
        <span
          className={`whitespace-pre text-center text-overline uppercase ${state === "upcoming" ? "text-secondary" : "text-primary"}`}
        >
          {label}
        </span>
      </Box>
    </li>
  );
}

type ProgressStepperProps = {
  /** One label per step. Figma shows 3, 4, or 5. A newline in a label starts a new line. */
  steps: string[];
  /** The position of the step in progress. Steps before it are done. */
  currentStep: number;
  /** The step it shows first, then fills on to `currentStep` from, as onboarding does between screens. */
  previousStep?: number;
  /**
   * Shortens the lines so the stepper fits a phone, and insets it there so the first and last
   * labels, which reach past their markers, stay on screen. Only onboarding sets it: create-outfit's
   * long labels collide at phone width.
   */
  shrinkToFit?: boolean;
};

export function ProgressStepper({
  steps,
  currentStep,
  previousStep = currentStep,
  shrinkToFit = false,
}: ProgressStepperProps) {
  const reducedMotion = useReducedMotion();
  const [lineStep, setLineStep] = useState(previousStep);
  const [markerStep, setMarkerStep] = useState(previousStep);

  useEffect(() => {
    const lineTimer = setTimeout(() => setLineStep(currentStep), LINE_DELAY_MS);
    const markerTimer = setTimeout(() => setMarkerStep(currentStep), MARKER_DELAY_MS);

    return () => {
      clearTimeout(lineTimer);
      clearTimeout(markerTimer);
    };
  }, [currentStep]);

  const shownLineStep = reducedMotion ? currentStep : lineStep;
  const shownMarkerStep = reducedMotion ? currentStep : markerStep;

  return (
    <ol className={`flex ${shrinkToFit ? "max-sm:px-lg" : ""}`}>
      {steps.map((label, index) => {
        const hasLine = index < steps.length - 1;

        return (
          <Step
            key={label}
            label={label}
            state={stepState(index, shownMarkerStep)}
            line={hasLine ? (index < shownLineStep ? "filled" : "empty") : null}
            shrinks={shrinkToFit && hasLine}
          />
        );
      })}
    </ol>
  );
}
