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
  Link,
  Modal,
  OutfitCard,
  OutfitSlot,
  PageHeader,
  SectionHeader,
  Text,
  useToast,
} from "@/design-system";
import { AnswerList } from "@/features/outfits/create-outfit/answer-list";
import type { Step } from "@/features/outfits/create-outfit/create-outfit-options";
import { OutfitCollage } from "@/features/outfits/outfit-collage";
import { piecesLine } from "@/features/outfits/saved-outfits";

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
  const [savedIds, setSavedIds] = useState<Record<number, string>>({});
  const savedId = selectedIndex === null ? undefined : savedIds[selectedIndex];
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  // Set from the first click, which can land before the re-render that disables the buttons.
  const pendingSave = useRef<{ index: number; destination: "view" | "edit" } | null>(null);
  // The same destination as state, so only the button that was clicked shows it is loading.
  const [savingDestination, setSavingDestination] = useState<"view" | "edit" | null>(null);

  const saveMutation = useMutation({
    ...createOutfitMutation(),
    onSuccess: async (outfit) => {
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });

      if (pendingSave.current?.destination === "edit") {
        // Awaited so the save stays pending, and the buttons disabled, until the editor has opened.
        await navigate({ to: "/outfits/$outfitId/edit", params: { outfitId: outfit.id } });

        return;
      }

      const index = pendingSave.current?.index;
      pendingSave.current = null;
      setSavingDestination(null);

      if (index !== undefined) {
        setSavedIds((ids) => ({ ...ids, [index]: outfit.id }));
      }

      setDetailsOpen(true);
    },
    onError: () => {
      pendingSave.current = null;
      setSavingDestination(null);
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

    pendingSave.current = { index: selectedIndex, destination };
    setSavingDestination(destination);
    saveMutation.mutate({
      body: {
        name: `${occasion} outfit ${selectedIndex + 1}`.slice(0, 100),
        tags: suggestedTags,
        product_ids: outfitPieces(selected).map((piece) => piece.id),
      },
    });
  }

  return (
    <Box className="flex min-h-screen flex-col">
      <PageHeader
        title={occasion}
        logoTo="/"
        actions={
          <>
            <Button
              label="Event details"
              variant="secondary"
              size="sm"
              onClick={() => setDetailsOpen(true)}
            />
            {selected &&
              (savedId ? (
                <Link to="/" variant="primary" size="sm">
                  Home
                </Link>
              ) : (
                <Button
                  label="Save outfit"
                  size="sm"
                  disabled={saveMutation.isPending}
                  loading={savingDestination === "view"}
                  onClick={() => save("view")}
                />
              ))}
          </>
        }
      />
      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Event details"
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
      <Box className="relative flex flex-1 flex-col">
        <Button
          label="Back"
          variant="ghost"
          leadingIcon={ArrowLeftIcon}
          className="absolute left-xxxl top-lg"
          disabled={saveMutation.isPending}
          onClick={selected ? () => setSelectedIndex(null) : onBack}
        />
        {selectedIndex !== null && selected ? (
          <Box className="flex flex-1">
            <Box className="flex flex-1 flex-col items-center justify-center gap-md p-xxxl">
              <Box className="h-outfit-lg w-outfit-lg bg-surface">
                <OutfitCollage products={outfitPieces(selected)} />
              </Box>
              <Button
                label="Customize"
                variant="secondary"
                className="w-outfit-lg"
                disabled={saveMutation.isPending}
                loading={savingDestination === "edit"}
                onClick={() =>
                  savedId
                    ? void navigate({
                        to: "/outfits/$outfitId/edit",
                        params: { outfitId: savedId },
                      })
                    : save("edit")
                }
              />
            </Box>
            <Box className="flex flex-col gap-md border-l px-xl py-lg">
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
          <Box className="flex flex-col items-center gap-xxxl p-xxxl">
            <Box className="flex flex-col items-center gap-xs text-center">
              <Text variant="headline">Select your favorite outfit</Text>
              <Text variant="caption" className="text-secondary">
                You can finetune it after.
              </Text>
            </Box>
            <Box className="flex flex-wrap justify-center gap-xxxl">
              {outfits.map((outfit, index) => {
                const pieces = outfitPieces(outfit);

                return (
                  <OutfitCard
                    // An outfit's place in the list is its only identity: outfit n takes each slot's nth match.
                    key={index}
                    mode="single"
                    title={`${occasion} outfit ${index + 1}`}
                    pieces={piecesLine(pieces)}
                    src={null}
                    image={<OutfitCollage products={pieces} />}
                    selected={false}
                    onSelectedChange={() => setSelectedIndex(index)}
                  />
                );
              })}
            </Box>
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
