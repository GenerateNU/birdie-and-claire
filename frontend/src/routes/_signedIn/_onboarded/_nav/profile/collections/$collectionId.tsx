import { ArrowLeftIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  Spinner,
  Text,
  TextButton,
} from "@/design-system";
import {
  collectionQueryOptions,
  isCollectionNotFound,
} from "@/features/collections/collection-query";
import { EditCollection } from "@/features/collections/edit-collection";
import { useCollectionOutfits } from "@/features/collections/use-collection-outfits";
import { OutfitList } from "@/features/outfits/outfit-list";
import { isEmptyList } from "@/features/outfits/saved-outfits";

export const Route = createFileRoute(
  "/_signedIn/_onboarded/_nav/profile/collections/$collectionId",
)({
  component: CollectionDetailPage,
});

function CollectionDetailPage() {
  const { collectionId } = Route.useParams();
  const navigate = useNavigate();
  const collectionQuery = useQuery(collectionQueryOptions(collectionId));
  const [editing, setEditing] = useState(false);

  function backToCollections() {
    void navigate({ to: "/profile/collections" });
  }

  if (collectionQuery.isPending) {
    return <Spinner />;
  }

  if (isCollectionNotFound(collectionQuery.error)) {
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
      />
    );
  }

  const collection = collectionQuery.data;

  return (
    <>
      <Box className="mb-lg flex flex-col gap-md">
        <TextButton
          label="All collections"
          leadingIcon={ArrowLeftIcon}
          typography="overline"
          onClick={backToCollections}
          className="self-start uppercase text-secondary hover:text-primary"
        />
        <Box className="flex items-center justify-between gap-md">
          <Box className="flex min-w-0 flex-col gap-xs">
            <Text variant="heading" className="break-words">
              {collection.name}
            </Text>
            {collection.description && (
              <Text variant="caption" className="text-secondary">
                {collection.description}
              </Text>
            )}
          </Box>
          <Button
            label="Edit collection"
            variant="secondary"
            leadingIcon={PencilSimpleIcon}
            onClick={() => setEditing(true)}
          />
        </Box>
      </Box>
      <CollectionOutfits collectionId={collection.id} collectionName={collection.name} />
      {editing && (
        <EditCollection
          collection={collection}
          startWith="edit"
          onClose={() => setEditing(false)}
          onDeleted={backToCollections}
        />
      )}
    </>
  );
}

type CollectionOutfitsProps = {
  collectionId: string;
  collectionName: string;
};

function CollectionOutfits({ collectionId, collectionName }: CollectionOutfitsProps) {
  const navigate = useNavigate();
  const outfits = useCollectionOutfits(collectionId);

  if (outfits.status === "loading") {
    return (
      <Box
        role="status"
        aria-label="Loading this collection's outfits"
        className="grid grid-cols-1 gap-lg sm:grid-cols-2 lg:grid-cols-3"
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="aspect-[3/1]" />
        ))}
      </Box>
    );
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
      <ErrorState message="Couldn't load this collection's outfits." onRetry={outfits.retry} />
    );
  }

  return (
    <>
      {isEmptyList(outfits.outfits.length, outfits.hasMore) ? (
        <EmptyState
          title="Nothing here yet"
          description={`Add outfits to ${collectionName} to see them here`}
          action={{
            label: "Browse all outfits",
            onClick: () => void navigate({ to: "/profile/outfits" }),
          }}
          className="my-auto"
        />
      ) : (
        <OutfitList
          outfits={outfits.outfits}
          hasMore={outfits.hasMore}
          onLoadMore={outfits.loadMore}
          onOpen={(outfitId) => void navigate({ to: "/outfits/$outfitId", params: { outfitId } })}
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
