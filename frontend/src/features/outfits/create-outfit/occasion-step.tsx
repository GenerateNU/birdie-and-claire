import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useState } from "react";

import {
  AddTile,
  Box,
  Button,
  ImageOptionCard,
  Modal,
  Page,
  Text,
  TextArea,
} from "@/design-system";
import { occasions } from "@/features/outfits/create-outfit/create-outfit-options";

type OccasionStepProps = {
  /** The picked card's occasion, or null for none or a typed one. */
  cardOccasion: string | null;
  /** The occasion typed into Something else, which the modal starts from. */
  customOccasion: string;
  onSelectCard: (occasion: string, pressed: boolean) => void;
  /** Called with the trimmed text once the shopper confirms their own occasion. */
  onCustomOccasion: (occasion: string) => void;
  /** Called once the Something else modal has faded out. */
  onCustomOccasionClosed: () => void;
  canContinue: boolean;
  onNext: () => void;
  onBack: () => void;
};

/** The occasion: a photo card, or the shopper's own words in Something else. */
export function OccasionStep({
  cardOccasion,
  customOccasion,
  onSelectCard,
  onCustomOccasion,
  onCustomOccasionClosed,
  canContinue,
  onNext,
  onBack,
}: OccasionStepProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState("");

  function openCustom() {
    setDraft(customOccasion);
    setCustomOpen(true);
  }

  return (
    <Page className="flex flex-col items-center justify-center gap-xl">
      <Text variant="display" className="text-center max-md:text-heading-l">
        What’s the occasion?
      </Text>
      <Box
        role="group"
        aria-label="Occasion"
        className="grid grid-cols-2 items-start gap-md sm:flex sm:flex-wrap sm:justify-center sm:gap-lg"
      >
        {occasions.map(({ name, src }) => (
          <ImageOptionCard
            key={name}
            // A wrapping `uppercase` doesn't reach the label: Tailwind's preflight resets
            // text-transform on buttons, and the card is one.
            label={name.toUpperCase()}
            src={src}
            size="lg-fluid"
            pressed={cardOccasion === name}
            onPressedChange={(pressed) => onSelectCard(name, pressed)}
          />
        ))}
        <AddTile title="Something else?" label="Add your own" onClick={openCustom} />
      </Box>
      <Box className="flex flex-col items-center gap-xs">
        <Button label="Next" disabled={!canContinue} onClick={onNext} />
        <Button
          label="Back"
          variant="ghost"
          size="sm"
          leadingIcon={ArrowLeftIcon}
          onClick={onBack}
        />
      </Box>
      <Modal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        onClosed={onCustomOccasionClosed}
        title="Describe your own occasion"
        dismissible
        actions={[
          { label: "Cancel", variant: "ghost", onClick: () => setCustomOpen(false) },
          {
            label: "Continue",
            variant: "primary",
            disabled: draft.trim() === "",
            onClick: () => {
              onCustomOccasion(draft.trim());
              setCustomOpen(false);
            },
          },
        ]}
      >
        <TextArea
          label="Describe the occasion"
          placeholder="Type anything here, like a baby shower"
          maxLength={250}
          value={draft}
          onValueChange={setDraft}
        />
      </Modal>
    </Page>
  );
}
