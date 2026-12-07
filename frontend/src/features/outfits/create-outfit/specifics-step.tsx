import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { Box, ChoiceGroup, Modal } from "@/design-system";
import {
  specificsOptions,
  type SpecificsAnswer,
} from "@/features/outfits/create-outfit/create-outfit-options";
import { IncludedProductsPicker } from "@/features/outfits/create-outfit/included-products-picker";
import { StepScreen } from "@/features/outfits/create-outfit/step-screen";

type SpecificsStepProps = {
  answer: SpecificsAnswer | null;
  onAnswerChange: (answer: SpecificsAnswer) => void;
  onNext: () => void;
  onBack: () => void;
  /** The picker for the Birdie & Claire items, opened by Next after a yes. */
  picker: {
    open: boolean;
    includedProducts: BirdieAndClaireProductResponse[];
    onStyle: (products: BirdieAndClaireProductResponse[]) => void;
    onClose: () => void;
    onClosed: () => void;
  };
};

/** Whether to build the outfit around Birdie & Claire items, and which ones. */
export function SpecificsStep({
  answer,
  onAnswerChange,
  onNext,
  onBack,
  picker,
}: SpecificsStepProps) {
  return (
    <StepScreen
      step="specifics"
      title="Are there any specific Birdie & Claire items you would like to include?"
      description={null}
      // Arrow keys select a radio, so the answer waits for Next rather than acting on select.
      next={{ onClick: onNext, disabled: answer === null }}
      onBack={onBack}
    >
      <Box className="mx-auto max-w-content-sm">
        <ChoiceGroup
          accessibleLabel="Include Birdie & Claire items?"
          options={specificsOptions}
          value={answer}
          onValueChange={onAnswerChange}
        />
      </Box>
      <Modal
        open={picker.open}
        onClose={picker.onClose}
        onClosed={picker.onClosed}
        title="Style Birdie & Claire Items"
        actions={[]}
        dismissible
        size="lg"
      >
        {/* The modal keeps its content mounted while it fades out, and reopening then would keep
            the dismissed picks. Mounting only while open starts each opening from includedProducts. */}
        {picker.open && (
          <IncludedProductsPicker
            initialProducts={picker.includedProducts}
            onStyle={picker.onStyle}
          />
        )}
      </Modal>
    </StepScreen>
  );
}
