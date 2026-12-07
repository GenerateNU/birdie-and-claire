import { PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";

import { listCollectionsOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { CollectionSummaryResponse } from "@/api/generated/types.gen";
import {
  Box,
  Button,
  CollectionCard,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from "@/design-system";
import { CollectionFormDialog } from "@/features/collections/collection-form-dialog";
import { EditCollection } from "@/features/collections/edit-collection";
import { SavedOutfitsLayout } from "@/features/outfits/saved-outfits-layout";
import { useCreateCollection } from "@/features/collections/use-create-collection";
import { useDialog } from "@/lib/use-dialog";

// The card has three image slots, and the API sends up to four thumbnails.
const CARD_IMAGE_COUNT = 3;

type Editing = { collection: CollectionSummaryResponse; startWith: "edit" | "delete" };

/** Saved Outfits on its Collections tab: a card per collection, and one that makes a new one. */
export function CollectionsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const collectionsQuery = useQuery(listCollectionsOptions());
  const createDialog = useDialog<true>();
  const editDialog = useDialog<Editing>();

  const createMutation = useCreateCollection();
  // The deleted card's menu had focus, so the list takes it once the card is gone.
  const listRef = useRef<HTMLUListElement>(null);
  // Unknown until the list loads, so the header button waits rather than appearing and leaving.
  const hasCollections = (collectionsQuery.data?.items.length ?? 0) > 0;

  function renderCollections() {
    if (collectionsQuery.isPending) {
      return (
        <Box role="status" aria-label="Loading your collections" className="flex flex-wrap gap-lg">
          {[0, 1, 2].map((card) => (
            <Box key={card} className="flex w-collection max-w-full flex-col gap-sm">
              <Skeleton className="h-collection w-full" />
              <Skeleton className="h-md w-1/2" />
              <Skeleton className="h-sm w-1/4" />
            </Box>
          ))}
        </Box>
      );
    }

    // Checked rather than isError, so a failed background refetch keeps the collections on screen.
    if (collectionsQuery.data === undefined) {
      return (
        <ErrorState
          message="Couldn't load your collections."
          onRetry={() => void collectionsQuery.refetch()}
          retrying={collectionsQuery.isFetching}
        />
      );
    }

    const collections = collectionsQuery.data.items;

    if (collections.length === 0) {
      return (
        <EmptyState
          title="No collections yet"
          description="Create a collection to organize your outfits"
          action={{
            label: "New collection",
            icon: PlusIcon,
            onClick: () => createDialog.show(true),
          }}
        />
      );
    }

    // A new card fades in, a deleted one fades out, and the rest slide into place.
    return (
      // As many card widths as fit, spread across the row as Figma does.
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-label="Collections"
        className="grid grid-cols-[repeat(auto-fill,min(theme(width.collection),100%))] justify-between gap-lg focus-ring"
      >
        <AnimatePresence initial={false}>
          {collections.map((collection) => (
            <motion.li
              key={collection.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <CollectionCard
                type="collection"
                title={collection.name}
                count={`${collection.outfit_count} ${collection.outfit_count === 1 ? "outfit" : "outfits"}`}
                images={collection.thumbnail_urls.slice(0, CARD_IMAGE_COUNT)}
                onOpen={() =>
                  void navigate({
                    to: "/profile/collections/$collectionId",
                    params: { collectionId: collection.id },
                  })
                }
                menu={{
                  label: `Actions for ${collection.name}`,
                  actions: [
                    {
                      label: "Edit collection",
                      onSelect: () => editDialog.show({ collection, startWith: "edit" }),
                    },
                    {
                      label: "Delete collection",
                      onSelect: () => editDialog.show({ collection, startWith: "delete" }),
                      destructive: true,
                    },
                  ],
                }}
              />
            </motion.li>
          ))}
          <motion.li key="new" layout="position">
            <CollectionCard type="new" onClick={() => createDialog.show(true)} />
          </motion.li>
        </AnimatePresence>
      </ul>
    );
  }

  return (
    <SavedOutfitsLayout
      active="collections"
      actions={
        hasCollections && (
          <Button
            label="New Collection"
            leadingIcon={PlusIcon}
            size="sm"
            onClick={() => createDialog.show(true)}
            className="animate-fade-in"
          />
        )
      }
    >
      {renderCollections()}
      {createDialog.target && (
        <CollectionFormDialog
          open={createDialog.open}
          title="New collection"
          submitLabel="Create collection"
          saving={createMutation.isPending}
          onClose={createDialog.hide}
          onClosed={createDialog.clear}
          onSave={(values) =>
            createMutation.mutate(
              { body: values },
              {
                onSuccess: () => {
                  toast.show({ message: "Collection created", variant: "success" });
                  createDialog.hide();
                },
              },
            )
          }
        />
      )}
      {editDialog.target && (
        <EditCollection
          collection={editDialog.target.collection}
          startWith={editDialog.target.startWith}
          open={editDialog.open}
          onClose={editDialog.hide}
          onClosed={editDialog.clear}
          onDeleted={() => {
            editDialog.hide();
            listRef.current?.focus();
          }}
        />
      )}
    </SavedOutfitsLayout>
  );
}
