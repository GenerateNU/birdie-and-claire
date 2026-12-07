import { TextArea } from "@/design-system";
import { StepScreen } from "@/features/outfits/create-outfit/step-screen";

type CustomStepProps = {
  custom: string;
  onCustomChange: (custom: string) => void;
  onNext: () => void;
  onBack: () => void;
};

/** Anything else the shopper wants the stylist to know, in their own words. Optional. */
export function CustomStep({ custom, onCustomChange, onNext, onBack }: CustomStepProps) {
  return (
    <StepScreen
      step="custom"
      title="Anything else you’d like to tell us?"
      description={
        "Fine-tune your outfit with more specific instructions and descriptions you’d want included.\nTotally optional, just a way for us to know more."
      }
      next={{ onClick: onNext, disabled: false }}
      onBack={onBack}
    >
      <TextArea
        label="Anything else you’d like to tell us"
        hideLabel
        placeholder="Make it cute…"
        maxLength={250}
        value={custom}
        onValueChange={onCustomChange}
        className="mx-auto w-full max-w-content-sm"
      />
    </StepScreen>
  );
}
