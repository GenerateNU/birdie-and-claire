import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import type { OutfitResponse } from "@/api/generated/types.gen";
import { AddTile, Box, LoadMoreSentinel, Modal, OutfitCard, Skeleton } from "@/design-system";
import { SaveToCollections } from "@/features/collections/save-to-collections";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { nextFocusAfterDelete, piecesLine } from "@/features/outfits/saved-outfits";
import { ShareOutfitDialog } from "@/features/outfits/share-outfit";
import { useDeleteOutfit } from "@/features/outfits/use-delete-outfit";
import { useDialog } from "@/lib/use-dialog";

// Asks for the next page when the sentinel is within a quarter of the viewport's height of the
// bottom edge, so the cards are there by the time the reader arrives.
const LOAD_AHEAD = "0px 0px 25% 0px";

// Columns are as many outfit-card widths (`width.outfit`) as fit, spread across the row. The padding
// is the hover outline's width, so the outline stays inside the list, and the negative margin keeps
// the cards on the page's edge.
const gridClasses =
  "grid grid-cols-[repeat(auto-fill,theme(width.outfit))] justify-between gap-x-md gap-y-outfit-row p-card-hover -m-card-hover";

/** Placeholder cards in the list's own grid, so nothing moves when the outfits arrive. */
export function OutfitListSkeleton({ label }: { label: string }) {
  return (
    <Box role="status" aria-label={label} className={gridClasses}>
      {[0, 1, 2, 3].map((item) => (
        <Box key={item} className="flex w-outfit flex-col gap-sm">
          <Skeleton className="h-outfit w-full" />
          <Skeleton className="h-sm w-3/4" />
          <Skeleton className="h-sm w-1/2" />
        </Box>
      ))}
    </Box>
  );
}

type OutfitListProps = {
  outfits: OutfitResponse[];
  hasMore: boolean;
  onLoadMore: () => void;
  /** Set while the next page loads, so the end of the list shows a spinner. */
  loadingMore: boolean;
  onOpen: (outfitId: string) => void;
  /** Whether the list ends with the tile that opens the outfit builder. */
  addTile: boolean;
};

export function OutfitList({
  outfits,
  hasMore,
  onLoadMore,
  loadingMore,
  onOpen,
  addTile,
}: OutfitListProps) {
  const navigate = useNavigate();
  const listRef = useRef<HTMLUListElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const deletion = useDeleteOutfit();
  const [outfitToDelete, setOutfitToDelete] = useState<OutfitResponse | null>(null);
  // An id rather than the outfit, so the dialog follows the list as it refetches after a share.
  const shareDialog = useDialog<string>();
  const outfitToShare = outfits.find((outfit) => outfit.id === shareDialog.target);
  const saveDialog = useDialog<string>();
  // Where focus goes after the modal has closed. It is set when a delete finishes, because the
  // open modal keeps focus until then.
  const focusAfterClose = useRef<{ outfitId: string | null } | null>(null);

  // Moves focus to where the deleted card was. Its menu button had focus and left with it.
  useEffect(() => {
    if (outfitToDelete !== null || focusAfterClose.current === null) {
      return;
    }

    const { outfitId } = focusAfterClose.current;
    focusAfterClose.current = null;

    // The first button in a card is the one that covers it and opens it. No id means the deleted
    // card was the last, so the list takes focus.
    const openButton =
      outfitId === null
        ? null
        : listRef.current?.querySelector<HTMLElement>(`[data-outfit-id="${outfitId}"] button`);

    (openButton ?? listRef.current)?.focus();
  }, [outfitToDelete]);

  // The Delete button is disabled while it loads, and the browser drops focus from a disabled
  // button. Focus on the error keeps it inside the modal, with Delete, the retry, a Tab away.
  useEffect(() => {
    if (deletion.errorMessage) {
      errorRef.current?.focus();
    }
  }, [deletion.errorMessage]);

  function cancelDelete() {
    setOutfitToDelete(null);
    deletion.reset();
  }

  function confirmDelete(outfit: OutfitResponse) {
    const nextId = nextFocusAfterDelete(
      outfits.map((item) => item.id),
      outfit.id,
    );

    deletion.deleteOutfit(outfit.id, () => {
      focusAfterClose.current = { outfitId: nextId };
      setOutfitToDelete(null);
    });
  }

  return (
    <>
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-label="Saved outfits"
        className={`${gridClasses} focus-ring`}
      >
        {/* A deleted card fades out, and the cards after it slide into its place. */}
        <AnimatePresence initial={false}>
          {outfits.map((outfit) => (
            <motion.li
              key={outfit.id}
              data-outfit-id={outfit.id}
              layout="position"
              exit={{ opacity: 0, scale: 0.96 }}
              className="animate-fade-in"
            >
              <OutfitCard
                mode="browse"
                title={outfit.name}
                pieces={piecesLine(outfit.products)}
                src={null}
                image={<OutfitCanvas products={outfit.products} variant="card" />}
                onOpen={() => onOpen(outfit.id)}
                menu={{
                  label: `Actions for ${outfit.name}`,
                  actions: [
                    {
                      label: "Edit",
                      onSelect: () =>
                        void navigate({
                          to: "/outfits/$outfitId/edit",
                          params: { outfitId: outfit.id },
                        }),
                    },
                    { label: "Add to collection", onSelect: () => saveDialog.show(outfit.id) },
                    { label: "Share", onSelect: () => shareDialog.show(outfit.id) },
                    {
                      label: "Delete",
                      destructive: true,
                      onSelect: () => setOutfitToDelete(outfit),
                    },
                  ],
                }}
              />
            </motion.li>
          ))}
        </AnimatePresence>
        {/* Spans the grid, so it only comes into view after the last card. */}
        {hasMore && (
          <LoadMoreSentinel
            as="li"
            onVisible={onLoadMore}
            loading={loadingMore}
            loadAhead={LOAD_AHEAD}
          />
        )}
        {/* Ends the list, so it waits for the last page rather than moving as pages load. */}
        {!hasMore && addTile && (
          <li className="flex">
            <AddTile
              size="outfit"
              title="Something else?"
              label="Add your own"
              onClick={() => void navigate({ to: "/create-outfit" })}
            />
          </li>
        )}
      </ul>
      <Modal
        open={outfitToDelete !== null}
        onClose={cancelDelete}
        dismissible
        busy={deletion.isPending}
        title="Delete this outfit?"
        message="This can't be undone."
        actions={[
          {
            label: "Cancel",
            variant: "secondary",
            onClick: cancelDelete,
            disabled: deletion.isPending,
          },
          {
            label: "Delete outfit",
            variant: "destructive",
            onClick: () => {
              // The modal is on screen a moment after it closes, and this does nothing then.
              if (outfitToDelete) {
                confirmDelete(outfitToDelete);
              }
            },
            loading: deletion.isPending,
          },
        ]}
      >
        {/* A plain p: Text takes no ref, and this needs one to take focus. */}
        {deletion.errorMessage && (
          <p
            ref={errorRef}
            role="alert"
            tabIndex={-1}
            className="animate-fade-in text-body-s text-error focus-ring"
          >
            {deletion.errorMessage}
          </p>
        )}
      </Modal>
      {outfitToShare && (
        <ShareOutfitDialog
          outfit={outfitToShare}
          open={shareDialog.open}
          onClose={shareDialog.hide}
          onClosed={shareDialog.clear}
        />
      )}
      {saveDialog.target && (
        <SaveToCollections
          outfitId={saveDialog.target}
          open={saveDialog.open}
          onClose={saveDialog.hide}
          onClosed={saveDialog.clear}
        />
      )}
    </>
  );
}
