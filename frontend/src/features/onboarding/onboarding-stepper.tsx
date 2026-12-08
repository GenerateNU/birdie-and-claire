import { ProgressStepper } from "@/design-system";
import { OnboardingRise } from "@/features/onboarding/onboarding-motion";

export type OnboardingStage = "owned-items" | "style" | "fit";

const stages: { stage: OnboardingStage; label: string }[] = [
  { stage: "owned-items", label: "Owned Items" },
  { stage: "style", label: "Style" },
  { stage: "fit", label: "Preferences" },
];

const stepLabels = stages.map((entry) => entry.label);

function stageIndex(stage: OnboardingStage) {
  return stages.findIndex((entry) => entry.stage === stage);
}

type OnboardingStepperProps = {
  stage: OnboardingStage;
  /** The stage the last stepper showed, which this one fills on from. */
  previousStage: OnboardingStage;
};

export function OnboardingStepper({ stage, previousStage }: OnboardingStepperProps) {
  return (
    <OnboardingRise delay={0} duration={1} className="mx-auto w-onboarding-stepper max-w-full">
      <ProgressStepper
        steps={stepLabels}
        currentStep={stageIndex(stage)}
        previousStep={stageIndex(previousStage)}
        shrinkToFit
      />
    </OnboardingRise>
  );
}
