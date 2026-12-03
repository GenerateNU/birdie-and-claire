import { CoatHangerIcon, PlusIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";

import { Box, EmptyState, ErrorState, Skeleton } from "@/design-system";
import { CollectionFilter } from "@/features/collections/collection-filter";
import { SavedOutfitsLayout } from "@/features/collections/saved-outfits-layout";
import { useCollectionOutfits } from "@/features/collections/use-collection-outfits";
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
      {collectionId === undefined ? (
        <AllOutfits />
      ) : (
        <OutfitsInCollection collectionId={collectionId} />
      )}
    </SavedOutfitsLayout>
  );
}

function OutfitsLoading() {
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

function AllOutfits() {
  const saved = useSavedOutfits();
  const navigate = useNavigate();

  if (saved.status === "loading") {
    return <OutfitsLoading />;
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
          addTile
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

/** The All tab filtered to one collection, read from the same list as the collection's own page. */
function OutfitsInCollection({ collectionId }: { collectionId: string }) {
  const outfits = useCollectionOutfits(collectionId);
  const navigate = useNavigate();

  const showAllOutfits = {
    label: "Show all outfits",
    onClick: () => void navigate({ to: "/profile/outfits" }),
  };

  if (outfits.status === "loading") {
    return <OutfitsLoading />;
  }

  if (outfits.status === "collection-not-found") {
    return <EmptyState title="Collection not found" action={showAllOutfits} />;
  }

  if (outfits.status === "error") {
    return (
      <ErrorState message="Couldn't load this collection's outfits." onRetry={outfits.retry} />
    );
  }

  return (
    <>
      {isEmptyList(outfits.outfits.length, outfits.hasMore) ? (
        <EmptyState
          icon={CoatHangerIcon}
          title="No outfits in this collection yet"
          description="Outfits you add to this collection show up here"
          action={showAllOutfits}
        />
      ) : (
        <OutfitList
          outfits={outfits.outfits}
          hasMore={outfits.hasMore}
          onLoadMore={outfits.loadMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
          // A new outfit wouldn't land in the collection being shown.
          addTile={false}
        />
      )}
      {outfits.loadMoreError && (
        <ErrorState
          message={outfits.loadMoreError}
          onRetry={outfits.retryLoadMore}
          retryLabel="Retry"
        />
      )}
    </>
  );
}
