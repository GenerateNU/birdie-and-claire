import { CheckIcon } from "@phosphor-icons/react";

import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

type StepState = "done" | "current" | "upcoming";

function stepState(index: number, currentIndex: number): StepState {
  if (index < currentIndex) {
    return "done";
  }

  return index === currentIndex ? "current" : "upcoming";
}

const markerClasses = {
  done: "bg-primary text-inverse",
  current: "border-medium border-primary bg-card",
  upcoming: "border border-control bg-card",
} as const;

type StepProps = {
  label: string;
  state: StepState;
  /** The line to the next step. The last step has none. */
  showLine: boolean;
  /** Lets the step narrow, shortening its line, when the stepper is wider than its space. */
  shrinks: boolean;
};

function Step({ label, state, showLine, shrinks }: StepProps) {
  return (
    <li
      aria-current={state === "current" ? "step" : undefined}
      className={`flex flex-col gap-xs ${shrinks ? "" : "shrink-0"} ${showLine ? "w-step" : ""}`}
    >
      <Box className="flex items-center gap-xs">
        <Box
          className={`${markerClasses[state]} flex size-control shrink-0 items-center justify-center rounded-full motion-safe:transition-colors motion-safe:duration-base`}
        >
          {state === "done" && (
            <CheckIcon size={12} aria-hidden="true" className="motion-safe:animate-pop-in" />
          )}
          {state === "current" && (
            <Box className="size-xs rounded-full bg-primary motion-safe:animate-pop-in" />
          )}
        </Box>
        {showLine && (
          <Box
            className={joinClasses(
              "flex-1 border-t-medium motion-safe:transition-colors motion-safe:duration-base",
              state === "done" ? "border-primary" : undefined,
            )}
          />
        )}
      </Box>
      {/* Centered on the marker, so a label wider than it reaches past both sides, as in Figma. */}
      <Box className="flex w-control justify-center">
        <span
          className={`whitespace-pre text-center text-overline uppercase motion-safe:transition-colors ${state === "upcoming" ? "text-secondary" : "text-primary"}`}
        >
          {label}
          {state === "done" && <span className="sr-only">, done</span>}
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
  /**
   * Shortens the lines so the stepper fits a phone, and insets it there so the first and last
   * labels, which reach past their markers, stay on screen. Only onboarding sets it: create-outfit's
   * long labels collide at phone width.
   */
  shrinkToFit?: boolean;
};

export function ProgressStepper({ steps, currentStep, shrinkToFit = false }: ProgressStepperProps) {
  return (
    <ol className={`flex ${shrinkToFit ? "max-sm:px-lg" : ""}`}>
      {steps.map((label, index) => {
        const showLine = index < steps.length - 1;

        return (
          <Step
            key={label}
            label={label}
            state={stepState(index, currentStep)}
            showLine={showLine}
            shrinks={shrinkToFit && showLine}
          />
        );
      })}
    </ol>
  );
}
