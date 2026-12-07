import { CoatHangerIcon, PlusIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";

import { Box, EmptyState, ErrorState } from "@/design-system";
import { CollectionFilter } from "@/features/collections/collection-filter";
import { SavedOutfitsLayout } from "@/features/collections/saved-outfits-layout";
import { OutfitList, OutfitListSkeleton } from "@/features/outfits/outfit-list";
import { isEmptyList } from "@/features/outfits/saved-outfits";
import { useSavedOutfits } from "@/features/outfits/use-saved-outfits";

type AllOutfitsPageProps = {
  collectionIds: string[];
};

/** Saved Outfits on its All tab, filtered to the outfits in any of `collectionIds` when it has some. */
export function AllOutfitsPage({ collectionIds }: AllOutfitsPageProps) {
  const navigate = useNavigate();

  return (
    <SavedOutfitsLayout
      active="all"
      actions={
        <CollectionFilter
          collectionIds={collectionIds}
          onCollectionIdsChange={(nextCollectionIds) =>
            void navigate({ to: "/profile/outfits", search: { collection: nextCollectionIds } })
          }
        />
      }
    >
      <SavedOutfits collectionIds={collectionIds} />
    </SavedOutfitsLayout>
  );
}

function SavedOutfits({ collectionIds }: { collectionIds: string[] }) {
  const saved = useSavedOutfits(collectionIds);
  const navigate = useNavigate();
  const filtered = collectionIds.length > 0;

  const showAllOutfits = {
    label: "Show all outfits",
    onClick: () => void navigate({ to: "/profile/outfits" }),
  };

  if (saved.status === "loading") {
    return <OutfitListSkeleton label="Loading your outfits" />;
  }

  if (saved.status === "error") {
    return <ErrorState message={saved.message} onRetry={saved.retry} retrying={saved.retrying} />;
  }

  const emptyState = filtered ? (
    <EmptyState
      icon={CoatHangerIcon}
      title="No outfits in the chosen collections yet"
      description="Outfits you add to these collections show up here"
      action={showAllOutfits}
    />
  ) : (
    <EmptyState
      icon={CoatHangerIcon}
      title="No outfits yet"
      description="Your saved outfits live here"
      action={{
        label: "Add outfit",
        icon: PlusIcon,
        onClick: () => void navigate({ to: "/create-outfit" }),
      }}
    />
  );

  // While a changed filter loads, the last list stays on screen, dimmed, instead of skeletons.
  return (
    <Box
      aria-busy={saved.refreshing}
      className={`motion-safe:transition-opacity ${saved.refreshing ? "opacity-disabled" : ""}`}
    >
      {isEmptyList(saved.outfits.length, saved.hasMore) ? (
        emptyState
      ) : (
        <OutfitList
          outfits={saved.outfits}
          hasMore={saved.hasMore}
          onLoadMore={saved.loadMore}
          loadingMore={saved.loadingMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
          // A new outfit wouldn't land in the collections being shown.
          addTile={!filtered}
        />
      )}
      {saved.loadMoreError && (
        <ErrorState message={saved.loadMoreError} onRetry={saved.retryLoadMore} />
      )}
    </Box>
  );
}
