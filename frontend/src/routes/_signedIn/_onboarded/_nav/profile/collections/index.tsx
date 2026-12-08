import { PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { listCollectionsOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { CollectionSummaryResponse } from "@/api/generated/types.gen";
import { Button, CollectionCard, EmptyState, ErrorState, Spinner, useToast } from "@/design-system";
import { CollectionFormDialog } from "@/features/collections/collection-form-dialog";
import { EditCollection } from "@/features/collections/edit-collection";
import { SavedOutfitsLayout } from "@/features/collections/saved-outfits-layout";
import { useCreateCollection } from "@/features/collections/use-create-collection";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/collections/")({
  component: CollectionsPage,
});

// The card has three image slots, and the API sends up to four thumbnails.
const CARD_IMAGE_COUNT = 3;

type Editing = { collection: CollectionSummaryResponse; startWith: "edit" | "delete" };

function CollectionsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const collectionsQuery = useQuery(listCollectionsOptions());
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);

  const createMutation = useCreateCollection();
  const hasNoCollections = collectionsQuery.data?.items.length === 0;

  function renderCollections() {
    if (collectionsQuery.isPending) {
      return <Spinner />;
    }

    // Checked rather than isError, so a failed background refetch keeps the collections on screen.
    if (collectionsQuery.data === undefined) {
      return (
        <ErrorState
          message="Couldn't load your collections."
          onRetry={() => void collectionsQuery.refetch()}
        />
      );
    }

    const collections = collectionsQuery.data.items;

    if (collections.length === 0) {
      return (
        <EmptyState
          title="No collections yet"
          description="Create a collection to organize your clothing"
          action={{ label: "New collection", icon: PlusIcon, onClick: () => setCreating(true) }}
          className="my-auto"
        />
      );
    }

    // The tab panel scrolls and so clips, so the padding keeps each card's hover outline inside it.
    return (
      <ul className="flex flex-wrap gap-lg p-card-hover -my-card-hover">
        {collections.map((collection) => (
          <li key={collection.id}>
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
                    onSelect: () => setEditing({ collection, startWith: "edit" }),
                  },
                  {
                    label: "Delete collection",
                    onSelect: () => setEditing({ collection, startWith: "delete" }),
                    destructive: true,
                  },
                ],
              }}
            />
          </li>
        ))}
        <li>
          <CollectionCard type="new" onClick={() => setCreating(true)} />
        </li>
      </ul>
    );
  }

  return (
    <SavedOutfitsLayout
      active="collections"
      actions={
        !hasNoCollections && (
          <Button
            label="New Collection"
            leadingIcon={PlusIcon}
            size="sm"
            onClick={() => setCreating(true)}
          />
        )
      }
    >
      {renderCollections()}
      {creating && (
        <CollectionFormDialog
          title="New collection"
          submitLabel="Create collection"
          saving={createMutation.isPending}
          onClose={() => setCreating(false)}
          onSave={(values) =>
            createMutation.mutate(
              { body: values },
              {
                onSuccess: () => {
                  toast.show({ message: "Collection created" });
                  setCreating(false);
                },
              },
            )
          }
        />
      )}
      {editing && (
        <EditCollection
          collection={editing.collection}
          startWith={editing.startWith}
          onClose={() => setEditing(null)}
          onDeleted={() => setEditing(null)}
        />
      )}
    </SavedOutfitsLayout>
  );
}
