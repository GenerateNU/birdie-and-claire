import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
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
  ScreenTransition,
  SectionHeader,
  Text,
  useToast,
} from "@/design-system";
import { AnswerList } from "@/features/outfits/create-outfit/answer-list";
import type { Step } from "@/features/outfits/create-outfit/create-outfit-options";
import { defaultOutfitName } from "@/features/outfits/default-outfit-name";
import { OutfitCollage } from "@/features/outfits/outfit-collage";
import { tagsSchema } from "@/features/outfits/outfit-tags";
import { useLeaveGuard } from "@/features/outfits/use-leave-guard";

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
  // Edit inside Occasion details waits for the modal to close, so it fades out before the step leaves.
  const [stepToEdit, setStepToEdit] = useState<Step | null>(null);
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

      toast.show({ message: "Outfit Saved!", variant: "success" });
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
      tag.length <= (tagsSchema.element.maxLength ?? Infinity) &&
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
    <Box className="flex min-h-dvh flex-col">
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
        onClosed={() => {
          if (stepToEdit !== null) {
            onEdit(stepToEdit);
          }
        }}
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
          onEdit={(step) => {
            setStepToEdit(step);
            setDetailsOpen(false);
          }}
        />
      </Modal>
      <main className="relative flex flex-1 flex-col">
        <Button
          label="Back"
          variant="ghost"
          leadingIcon={ArrowLeftIcon}
          className="absolute left-md top-lg md:left-xxxl"
          disabled={saveMutation.isPending}
          onClick={selected ? () => setSelectedIndex(null) : onBack}
        />
        <ScreenTransition
          screenKey={selectedIndex === null ? "all" : String(selectedIndex)}
          className="flex flex-1 flex-col"
        >
          {selectedIndex !== null && selected ? (
            <Box className="flex flex-1 flex-col lg:flex-row">
              <Box className="flex flex-1 flex-col items-center justify-center gap-xxl px-md pb-xl pt-xxxl md:p-xxxl">
                <Box className="aspect-[4/5] w-outfit-lg max-w-full bg-surface">
                  <OutfitCollage products={outfitPieces(selected)} />
                </Box>
                <Box className="flex w-outfit-lg max-w-full flex-col gap-md">
                  <Button
                    label="Save outfit"
                    disabled={saveMutation.isPending}
                    loading={savingDestination === "view"}
                    loadingLabel="Saving…"
                    onClick={() => save("view")}
                  />
                  <Button
                    label="Customize"
                    variant="secondary"
                    disabled={saveMutation.isPending}
                    loading={savingDestination === "edit"}
                    loadingLabel="Opening the editor…"
                    onClick={() => save("edit")}
                  />
                </Box>
              </Box>
              <Box className="flex flex-col gap-md border-t px-md py-lg md:px-xl lg:border-l lg:border-t-0">
                <SectionHeader title="Outfit details" />
                <Box className="grid grid-cols-1 gap-md sm:grid-cols-2">
                  {outfitPieces(selected).map((piece) => (
                    <OutfitSlot
                      key={piece.id}
                      title={piece.title}
                      piece={{
                        src: piece.image_url,
                        bcStamp: piece.source === "birdie_and_claire",
                        name: piece.title,
                      }}
                    />
                  ))}
                </Box>
              </Box>
            </Box>
          ) : (
            <Box className="flex flex-col items-center gap-xl px-md pb-xl pt-xxxl md:gap-xxxl md:p-xxxl">
              <Box className="flex flex-col items-center gap-xs text-center">
                <Text variant="heading-l" as="h2">
                  Select your favorite outfit
                </Text>
                <Text variant="caption" className="text-secondary">
                  You can fine-tune it after.
                </Text>
              </Box>
              <Box className="flex flex-wrap justify-center gap-lg md:gap-xxxl">
                {outfits.map((outfit, index) => {
                  // The outfits rise in one after another.
                  return (
                    <Box
                      key={index}
                      style={{ animationDelay: `${index * 70}ms` }}
                      className="max-w-full animate-fade-in motion-safe:animate-rise-in"
                    >
                      <OutfitCard
                        // An outfit's place in the list is its only identity: outfit n takes each slot's nth match.
                        key={index}
                        mode="browse"
                        size="lg"
                        showFooter={false}
                        title={`${defaultOutfitName(occasion, index + 1)}: ${outfitPieces(outfit)
                          .map((piece) => piece.title)
                          .join(", ")}`}
                        src={null}
                        image={<OutfitCollage products={outfitPieces(outfit)} />}
                        onOpen={() => setSelectedIndex(index)}
                      />
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </ScreenTransition>
      </main>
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
