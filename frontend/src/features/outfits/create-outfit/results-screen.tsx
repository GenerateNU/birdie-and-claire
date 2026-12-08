import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { motion, type Variants } from "motion/react";
import { useRef, useState } from "react";

import {
  createOutfitMutation,
  listOutfitsInfiniteQueryKey,
} from "@/api/generated/@tanstack/react-query.gen";
import type {
  BirdieAndClaireProductResponse,
  RecommendationVibe,
  RecommendationResponse,
} from "@/api/generated/types.gen";
import {
  Box,
  Button,
  Modal,
  OutfitCard,
  OutfitSlot,
  PageHeader,
  SectionHeader,
  Text,
  useToast,
} from "@/design-system";
import { Spacing } from "@/design-system/tokens/spacing";
import { AnswerList } from "@/features/outfits/create-outfit/answer-list";
import type { Step } from "@/features/outfits/create-outfit/create-outfit-options";
import { defaultOutfitName } from "@/features/outfits/default-outfit-name";
import { OutfitCollage } from "@/features/outfits/outfit-collage";
import { useLeaveGuard } from "@/features/outfits/use-leave-guard";
import styles from "@/features/outfits/create-outfit/occasion-flow.module.css";

const MotionBox = motion.create(Box);

// Slower than the app's default transition, so the outfits arrive one by one. Reduced motion keeps
// the fade and drops the rise.
const outfitReveal: Variants = {
  hidden: { opacity: 0, y: Spacing.xl },
  shown: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" } },
};

type ResultsScreenProps = {
  occasion: string;
  weatherLabel: string | null;
  weatherSummary: string;
  vibe: RecommendationVibe | null;
  includedProducts: BirdieAndClaireProductResponse[];
  custom: string;
  outfits: RecommendationResponse["outfits"];
  onEdit: (step: Step) => void;
  /** Leaves the results for Review. */
  onBack: () => void;
};

export function ResultsScreen({
  occasion,
  weatherLabel,
  weatherSummary,
  vibe,
  includedProducts,
  custom,
  outfits,
  onEdit,
  onBack,
}: ResultsScreenProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selected = selectedIndex === null ? undefined : outfits[selectedIndex];
  const [detailsOpen, setDetailsOpen] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  // Set from the first click, which can land before the re-render that disables the buttons.
  const pendingSave = useRef<"view" | "edit" | null>(null);
  // The same destination as state, so only the button that was clicked shows it is loading.
  const [savingDestination, setSavingDestination] = useState<"view" | "edit" | null>(null);
  const leave = useLeaveGuard(savingDestination !== null);

  const saveMutation = useMutation({
    ...createOutfitMutation(),
    onSuccess: async (outfit) => {
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });
      // The save is still pending here, so the guard would hold this screen's own move, and a
      // navigation held during the save is answered with stay before it.
      leave.allowLeaving();
      leave.stay();

      if (pendingSave.current === "edit") {
        // Awaited so the save stays pending, and the buttons disabled, until the editor has opened.
        await navigate({ to: "/outfits/$outfitId/edit", params: { outfitId: outfit.id } });

        return;
      }

      toast.show({ message: "Outfit Saved!" });
      void navigate({ to: "/outfits/$outfitId", params: { outfitId: outfit.id }, replace: true });
    },
    onError: () => {
      pendingSave.current = null;
      setSavingDestination(null);
      // Drops a navigation held during the save, so the user sees the error and can retry or leave.
      leave.stay();
      toast.show({ message: "Couldn't save the outfit. Try again.", variant: "error" });
    },
  });

  const suggestedTags = [occasion, ...(weatherLabel ? [`${weatherLabel} Weather`] : [])].filter(
    (tag, index, tags) =>
      tag.length <= 30 &&
      tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index,
  );

  function save(destination: "view" | "edit") {
    if (selectedIndex === null || !selected || pendingSave.current) {
      return;
    }

    pendingSave.current = destination;
    setSavingDestination(destination);
    saveMutation.mutate({
      body: {
        name: defaultOutfitName(occasion, selectedIndex + 1),
        tags: suggestedTags,
        product_ids: outfitPieces(selected).map((piece) => piece.id),
      },
    });
  }

  return (
    // Clips the outfits' rise, which would otherwise flash a scrollbar while they settle.
    <Box className="flex h-dvh flex-col overflow-hidden">
      <PageHeader
        title={occasion}
        logoTo="/"
        actions={
          <Button
            label="Occasion details"
            variant="secondary"
            onClick={() => setDetailsOpen(true)}
          />
        }
      />
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Occasion details"
        size="lg"
        centered
        dismissible
        actions={[]}
      >
        <AnswerList
          disabled={saveMutation.isPending}
          occasion={occasion}
          weatherSummary={weatherSummary}
          vibe={vibe}
          includedProducts={includedProducts}
          custom={custom}
          onEdit={onEdit}
        />
      </Modal>
      <Box className="flex min-h-0 flex-1 flex-col">
        {/* Outside the scrolling list, so a card scrolled up can't cover it and take its clicks. */}
        <Box className="flex shrink-0 px-xxxl pt-lg">
          <Button
            label="Back"
            variant="ghost"
            leadingIcon={ArrowLeftIcon}
            disabled={saveMutation.isPending}
            onClick={selected ? () => setSelectedIndex(null) : onBack}
          />
        </Box>
        {selectedIndex !== null && selected ? (
          <Box className={styles.detail}>
            <Box className="flex min-h-0 flex-1 flex-col items-center justify-center gap-xxl p-xxxl">
              {/* Shrinks on a short screen, so the buttons stay on it without the page scrolling. */}
              <Box className="h-outfit-lg min-h-0 w-outfit-lg bg-surface">
                <OutfitCollage products={outfitPieces(selected)} />
              </Box>
              <Box className="flex w-outfit-lg shrink-0 flex-col gap-md">
                <Button
                  label="Save outfit"
                  disabled={saveMutation.isPending}
                  loading={savingDestination === "view"}
                  onClick={() => save("view")}
                />
                <Button
                  label="Customize"
                  variant="secondary"
                  disabled={saveMutation.isPending}
                  loading={savingDestination === "edit"}
                  onClick={() => save("edit")}
                />
              </Box>
            </Box>
            <Box className="flex flex-col gap-md overflow-y-auto border-l px-xl py-lg">
              <SectionHeader title="Outfit details" />
              <Box className="grid grid-cols-2 gap-md">
                {outfitPieces(selected).map((piece) => (
                  <OutfitSlot
                    key={piece.id}
                    title={piece.title}
                    piece={{ src: piece.image_url, bcStamp: piece.source === "birdie_and_claire" }}
                  />
                ))}
              </Box>
            </Box>
          </Box>
        ) : (
          <Box className={styles.results}>
            <Box className="flex flex-col items-center gap-xs text-center">
              <Text variant="headline">Select your favorite outfit</Text>
              <Text variant="caption" className="text-secondary">
                You can finetune it after.
              </Text>
            </Box>
            <MotionBox
              className={styles.outfits}
              initial="hidden"
              animate="shown"
              transition={{ staggerChildren: 0.2 }}
            >
              {outfits.map((outfit, index) => (
                // An outfit's place in the list is its only identity: outfit n takes each slot's nth match.
                <MotionBox key={index} variants={outfitReveal}>
                  <OutfitCard
                    mode="browse"
                    size="lg"
                    showFooter={false}
                    title={defaultOutfitName(occasion, index + 1)}
                    src={null}
                    image={<OutfitCollage products={outfitPieces(outfit)} />}
                    onOpen={() => setSelectedIndex(index)}
                  />
                </MotionBox>
              ))}
            </MotionBox>
          </Box>
        )}
      </Box>
    </Box>
  );
}

// In the order Figma lists them, with a jacket first and the accessories last. A one-piece outfit
// has a top only when the shopper included one to wear under it. A slot with no match is missing
// from the outfit.
function outfitPieces(outfit: RecommendationResponse["outfits"][number]) {
  return [
    outfit.jacket,
    outfit.top,
    outfit.kind === "one_piece" ? outfit.one_piece : outfit.bottom,
    outfit.shoe,
    ...outfit.accessories,
  ].flatMap((piece) => (piece === undefined ? [] : [piece]));
}
