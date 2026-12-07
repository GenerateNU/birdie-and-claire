import { CoatHangerIcon, PlusIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";

import { Box, EmptyState, ErrorState, Skeleton } from "@/design-system";
import { CollectionFilter } from "@/features/collections/collection-filter";
import { SavedOutfitsLayout } from "@/features/collections/saved-outfits-layout";
import { OutfitList } from "@/features/outfits/outfit-list";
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
    return (
      <Box
        role="status"
        aria-label="Loading your outfits"
        className="grid grid-cols-1 gap-lg sm:grid-cols-2 lg:grid-cols-3"
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="aspect-[3/1]" />
        ))}
      </Box>
    );
  }

  if (saved.status === "missing-collection") {
    return <EmptyState title="A chosen collection no longer exists" action={showAllOutfits} />;
  }

  if (saved.status === "error") {
    return <ErrorState message={saved.message} onRetry={saved.retry} />;
  }

  const emptyState = filtered ? (
    <EmptyState
      icon={CoatHangerIcon}
      title="No outfits in the chosen collections yet"
      description="Outfits you add to them show up here"
      action={showAllOutfits}
    />
  ) : (
    <EmptyState
      icon={CoatHangerIcon}
      title="No outfit yet"
      description="Your saved outfits live here"
      action={{
        label: "Add outfit",
        icon: PlusIcon,
        onClick: () => void navigate({ to: "/create-outfit" }),
      }}
    />
  );

  return (
    <>
      {isEmptyList(saved.outfits.length, saved.hasMore) ? (
        emptyState
      ) : (
        <OutfitList
          outfits={saved.outfits}
          hasMore={saved.hasMore}
          onLoadMore={saved.loadMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
          // A new outfit wouldn't land in the collections being shown.
          addTile={!filtered}
        />
      )}
      {saved.loadMoreError && (
        <ErrorState
          message={saved.loadMoreError}
          onRetry={saved.retryLoadMore}
          retryLabel="Retry"
        />
      )}
    </>
  );
}
