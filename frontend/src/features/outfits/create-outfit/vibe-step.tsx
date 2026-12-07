import type { RecommendationVibe } from "@/api/generated/types.gen";
import { Box, ImageOptionCard } from "@/design-system";
import { vibeCards } from "@/features/outfits/create-outfit/create-outfit-options";
import { StepScreen } from "@/features/outfits/create-outfit/step-screen";

type VibeStepProps = {
  vibe: RecommendationVibe | null;
  onVibeChange: (vibe: RecommendationVibe | null) => void;
  onNext: () => void;
  onBack: () => void;
};

/** One vibe for the outfit, picked from photo cards. */
export function VibeStep({ vibe, onVibeChange, onNext, onBack }: VibeStepProps) {
  return (
    <StepScreen
      step="vibe"
      title="What vibe describes you best?"
      description={null}
      next={{ onClick: onNext, disabled: vibe === null }}
      onBack={onBack}
    >
      <Box
        role="group"
        aria-label="Vibe"
        className="grid grid-cols-2 gap-md sm:flex sm:flex-wrap sm:justify-center sm:gap-lg"
      >
        {vibeCards.map((card) => (
          <ImageOptionCard
            key={card.vibe}
            label={card.label.toUpperCase()}
            src={card.src}
            size="lg-fluid"
            pressed={vibe === card.vibe}
            onPressedChange={(pressed) => onVibeChange(pressed ? card.vibe : null)}
          />
        ))}
      </Box>
    </StepScreen>
  );
}
