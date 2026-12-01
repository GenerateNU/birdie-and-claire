import { CoatHangerIcon, PlusIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";

import { Box, EmptyState, ErrorState, Skeleton } from "@/design-system";
import { CollectionFilter } from "@/features/collections/collection-filter";
import { SavedOutfitsLayout } from "@/features/collections/saved-outfits-layout";
import { OutfitList } from "@/features/outfits/outfit-list";
import { isEmptyList } from "@/features/outfits/saved-outfits";
import { useSavedOutfits } from "@/features/outfits/use-saved-outfits";

type AllOutfitsPageProps = {
  collectionId: string | undefined;
};

/** Saved Outfits on its All tab, filtered to one collection when `collectionId` is set. */
export function AllOutfitsPage({ collectionId }: AllOutfitsPageProps) {
  const navigate = useNavigate();

  return (
    <SavedOutfitsLayout
      active="all"
      actions={
        <CollectionFilter
          collectionId={collectionId}
          onCollectionIdChange={(nextCollectionId) =>
            void navigate({
              to: "/profile/outfits",
              search: nextCollectionId === undefined ? {} : { collection: nextCollectionId },
            })
          }
        />
      }
    >
      <AllOutfits collectionId={collectionId} />
    </SavedOutfitsLayout>
  );
}

function AllOutfits({ collectionId }: { collectionId: string | undefined }) {
  const saved = useSavedOutfits(collectionId);
  const navigate = useNavigate();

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

  if (saved.status === "error" && saved.collectionNotFound) {
    return (
      <EmptyState
        title="Collection not found"
        action={{
          label: "Show all outfits",
          onClick: () => void navigate({ to: "/profile/outfits" }),
        }}
      />
    );
  }

  if (saved.status === "error") {
    return <ErrorState message={saved.message} onRetry={saved.retry} />;
  }

  return (
    <>
      {isEmptyList(saved.outfits.length, saved.hasMore) ? (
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
      ) : (
        <OutfitList
          outfits={saved.outfits}
          hasMore={saved.hasMore}
          onLoadMore={saved.loadMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
          // A new outfit wouldn't land in the collection being shown.
          addTile={collectionId === undefined}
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
