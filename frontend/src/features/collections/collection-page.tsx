import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { Box, Button, EmptyState, ErrorState, IconButton, Skeleton, Text } from "@/design-system";
import { collectionQueryOptions } from "@/features/collections/collection-query";
import { EditCollection } from "@/features/collections/edit-collection";
import { useCollectionOutfits } from "@/features/collections/use-collection-outfits";
import { OutfitList, OutfitListSkeleton } from "@/features/outfits/outfit-list";
import { isEmptyList } from "@/features/outfits/saved-outfits";
import { useDialog } from "@/lib/use-dialog";
import { isNotFound } from "@/lib/not-found";

type CollectionPageProps = {
  collectionId: string;
};

/** One collection: its name and description, an Edit button, and its outfits. */
export function CollectionPage({ collectionId }: CollectionPageProps) {
  const navigate = useNavigate();
  const collectionQuery = useQuery(collectionQueryOptions(collectionId));
  const editDialog = useDialog<true>();

  function backToCollections() {
    void navigate({ to: "/profile/collections" });
  }

  if (collectionQuery.isPending) {
    return <CollectionPageSkeleton />;
  }

  if (isNotFound(collectionQuery.error)) {
    return (
      <EmptyState
        title="Collection not found"
        action={{ label: "Back to collections", onClick: backToCollections }}
      />
    );
  }

  // Checked rather than isError, so a failed background refetch keeps the collection on screen.
  if (collectionQuery.data === undefined) {
    return (
      <ErrorState
        message="Couldn't load this collection."
        onRetry={() => void collectionQuery.refetch()}
        retrying={collectionQuery.isFetching}
      />
    );
  }

  const collection = collectionQuery.data;

  return (
    <Box className="animate-fade-in">
      <Box className="mb-lg flex items-start gap-md">
        <IconButton
          icon={ArrowLeftIcon}
          label="Back to collections"
          variant="ghost"
          onClick={backToCollections}
        />
        <Box className="flex min-w-0 flex-1 flex-col gap-xxs">
          <Text variant="heading">{collection.name}</Text>
          {collection.description && <Text variant="body">{collection.description}</Text>}
        </Box>
        <Button label="Edit" variant="secondary" size="sm" onClick={() => editDialog.show(true)} />
      </Box>
      <CollectionOutfits collectionId={collection.id} />
      {editDialog.target && (
        <EditCollection
          open={editDialog.open}
          collection={collection}
          startWith="edit"
          onClose={editDialog.hide}
          onClosed={editDialog.clear}
          onDeleted={backToCollections}
        />
      )}
    </Box>
  );
}

function CollectionPageSkeleton() {
  return (
    <Box role="status" aria-label="Loading this collection">
      <Box className="mb-lg flex items-start gap-md">
        <Skeleton className="size-xxl" />
        <Box className="flex flex-1 flex-col gap-xs">
          <Skeleton className="h-xxl w-1/3" />
          <Skeleton className="h-sm w-1/2" />
        </Box>
      </Box>
      <OutfitListSkeleton label="Loading this collection's outfits" />
    </Box>
  );
}

function CollectionOutfits({ collectionId }: { collectionId: string }) {
  const navigate = useNavigate();
  const outfits = useCollectionOutfits(collectionId);

  if (outfits.status === "loading") {
    return <OutfitListSkeleton label="Loading this collection's outfits" />;
  }

  // The collection loaded above, so this means it was deleted while the page was open.
  if (outfits.status === "collection-not-found") {
    return (
      <EmptyState
        title="Collection not found"
        action={{
          label: "Back to collections",
          onClick: () => void navigate({ to: "/profile/collections" }),
        }}
      />
    );
  }

  if (outfits.status === "error") {
    return (
      <ErrorState
        message="Couldn't load this collection's outfits."
        onRetry={outfits.retry}
        retrying={outfits.retrying}
      />
    );
  }

  return (
    <>
      {isEmptyList(outfits.outfits.length, outfits.hasMore) ? (
        <EmptyState title="No outfits in this collection yet" />
      ) : (
        <OutfitList
          outfits={outfits.outfits}
          hasMore={outfits.hasMore}
          onLoadMore={outfits.loadMore}
          loadingMore={outfits.loadingMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
          addTile={false}
        />
      )}
      {outfits.loadMoreError && (
        <ErrorState message={outfits.loadMoreError} onRetry={outfits.retryLoadMore} />
      )}
    </>
  );
}
