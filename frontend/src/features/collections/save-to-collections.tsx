import { useForm } from "@tanstack/react-form";
import { type MutationFunctionContext, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";

import {
  addCollectionOutfitMutation,
  listCollectionOutfitsInfiniteQueryKey,
  listCollectionsInfiniteOptions,
  listCollectionsQueryKey,
  listOutfitsInfiniteQueryKey,
  removeCollectionOutfitMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import {
  Box,
  CheckboxList,
  ErrorState,
  Form,
  LoadMoreSentinel,
  Modal,
  Skeleton,
  Text,
  TextField,
} from "@/design-system";
import { zCreateCollectionInputBody } from "@/api/generated/zod.gen";
import { collectionNameSchema } from "@/features/collections/collection-form-dialog";
import { useCreateCollection } from "@/features/collections/use-create-collection";
import { useLoadMore } from "@/lib/use-load-more";
import { useDialog } from "@/lib/use-dialog";
import { usePagination } from "@/lib/use-pagination";

type CollectionChange = { collectionId: string; checked: boolean };

/** How the user left a box, and whether its collection held the outfit when they touched it. */
type CollectionCheck = { checked: boolean; saved: boolean };

type SaveToCollectionsProps = {
  outfitId: string;
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
};

/**
 * The "Save outfit to" picker. Checking and unchecking only marks the boxes; Done sends one add or
 * remove per changed box. Mount it fresh for each opening, through useDialog, so each opening starts
 * from what's saved.
 */
export function SaveToCollections({ outfitId, open, onClose, onClosed }: SaveToCollectionsProps) {
  const queryClient = useQueryClient();

  const collectionsQuery = usePagination(
    listCollectionsInfiniteOptions({ query: { outfit_id: outfitId } }),
  );

  const { fetchNextPage, isFetching, isFetchingNextPage, isFetchNextPageError } = collectionsQuery;

  // Each box the user touched, by collection ID, so the rest keep following what's saved. A box
  // ticked and unticked again is here too, matching what's saved.
  const [userChecks, setUserChecks] = useState<Record<string, CollectionCheck>>({});
  const createDialog = useDialog<true>();

  const addOptions = addCollectionOutfitMutation();
  const removeOptions = removeCollectionOutfitMutation();

  const saveMutation = useMutation({
    mutationFn: async (changes: CollectionChange[], context: MutationFunctionContext) => {
      const results = await Promise.allSettled(
        changes.map(({ collectionId, checked }) => {
          const variables = { path: { id: collectionId, outfit_id: outfitId } };

          return checked
            ? addOptions.mutationFn?.(variables, context)
            : removeOptions.mutationFn?.(variables, context);
        }),
      );

      const failures = results.filter(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );

      if (failures.length > 0) {
        throw new AggregateError(
          failures.map((failure) => failure.reason),
          "Some collection changes failed",
        );
      }
    },
    onSettled: (_data, _error, changes) => {
      for (const { collectionId } of changes) {
        void queryClient.invalidateQueries({
          queryKey: listCollectionOutfitsInfiniteQueryKey({ path: { id: collectionId } }),
        });
      }

      // The saved outfits can be filtered to the changed collections.
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });

      // Returned, so the save stays pending until the picker's boxes show what really saved.
      return queryClient.invalidateQueries({ queryKey: listCollectionsQueryKey() });
    },
  });

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  const collections = collectionsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  // From the boxes touched rather than the list, so a change still saves when its collection isn't
  // in the loaded pages: one made with Create New whose refresh failed, or one a refresh pushed
  // past the last loaded page.
  const unsavedChanges = Object.entries(userChecks)
    .filter(([, check]) => check.checked !== check.saved)
    .map(([collectionId, { checked }]) => ({ collectionId, checked }));

  function save() {
    if (unsavedChanges.length === 0) {
      onClose();

      return;
    }

    saveMutation.mutate(unsavedChanges, {
      onSuccess: onClose,
      // Some changes may have saved before one failed, so the boxes start over from what the
      // refetch says is saved.
      onError: () => setUserChecks({}),
    });
  }

  function renderCollections() {
    if (collectionsQuery.isPending) {
      return (
        <Box role="status" aria-label="Loading your collections" className="flex flex-col gap-sm">
          {[0, 1, 2].map((row) => (
            <Box key={row} className="flex items-center justify-between gap-md py-xxs">
              <Skeleton className="h-md w-1/2" />
              <Skeleton className="size-control" />
            </Box>
          ))}
        </Box>
      );
    }

    // Checked rather than isError, so a failed background refetch keeps the boxes on screen.
    if (collectionsQuery.data === undefined) {
      return (
        <ErrorState
          message="Couldn't load your collections."
          onRetry={() => void collectionsQuery.refetch()}
          retrying={collectionsQuery.isFetching}
        />
      );
    }

    if (collections.length === 0) {
      return <Text variant="body">No collections yet</Text>;
    }

    return (
      <>
        <CheckboxList
          label="Collections"
          items={collections.map((collection) => {
            // From this row's contains_outfit, not the touched box's `saved`: outfit_count comes
            // in the same response, while `saved` can be from before a refetch.
            const containsOutfit = collection.contains_outfit === true;
            const checked = userChecks[collection.id]?.checked ?? containsOutfit;
            const count = outfitCountWithCheck(collection.outfit_count, containsOutfit, checked);

            return { value: collection.id, label: `${collection.name} (${count})`, checked };
          })}
          onCheckedChange={(collectionId, checked) => {
            const saved = collections.some(
              (collection) => collection.id === collectionId && collection.contains_outfit === true,
            );

            setUserChecks((current) => ({ ...current, [collectionId]: { checked, saved } }));
          }}
          // A box changed now would be left out of the save that's running.
          disabled={saveMutation.isPending}
        />
        {collectionsQuery.hasNextPage && (
          <LoadMoreSentinel as="div" onVisible={loadMore} loading={isFetchingNextPage} />
        )}
        {isFetchNextPageError && (
          <ErrorState
            message="Couldn't load more collections."
            onRetry={() => void fetchNextPage()}
          />
        )}
      </>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      onClosed={onClosed}
      title="Save outfit to"
      subtitle="Add this outfit to a collection, or start a new one"
      dismissible
      busy={saveMutation.isPending}
      leadingAction={{
        label: "Create New",
        variant: "secondary",
        onClick: () => createDialog.show(true),
        disabled: saveMutation.isPending,
      }}
      actions={[
        {
          label: "Done",
          variant: "primary",
          onClick: save,
          loading: saveMutation.isPending,
          loadingLabel: "Saving…",
          disabled: collectionsQuery.data === undefined,
        },
      ]}
    >
      {saveMutation.isError && (
        <ErrorState message="Couldn't save all your changes. Check the boxes and press Done again." />
      )}
      {renderCollections()}
      {/* Opens over the picker, which keeps its boxes underneath. */}
      {createDialog.target && (
        <CreateCollectionDialog
          open={createDialog.open}
          onBack={createDialog.hide}
          onClosed={createDialog.clear}
          onCreated={(collectionId) => {
            setUserChecks((current) => ({
              ...current,
              [collectionId]: { checked: true, saved: false },
            }));
            createDialog.hide();
          }}
        />
      )}
    </Modal>
  );
}

/** The count a row shows: the saved count, moved by one when its box differs from what's saved. */
function outfitCountWithCheck(savedCount: number, containsOutfit: boolean, checked: boolean) {
  if (checked === containsOutfit) {
    return savedCount;
  }

  return checked ? savedCount + 1 : savedCount - 1;
}

// The body's description is optional, and this dialog only asks for the name.
const createCollectionSchema = z.object({ name: collectionNameSchema });

type CreateCollectionDialogProps = {
  open: boolean;
  onBack: () => void;
  onClosed: () => void;
  onCreated: (collectionId: string) => void;
};

/**
 * The picker's own create box, name only and titled "Create New Collection" as Figma draws it. The
 * Collections page creates with CollectionFormDialog, which also asks for a description; both share
 * the name rule and the request.
 */
function CreateCollectionDialog({
  open,
  onBack,
  onClosed,
  onCreated,
}: CreateCollectionDialogProps) {
  const createMutation = useCreateCollection();

  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createCollectionSchema },
    onSubmit: ({ value }) =>
      createMutation.mutate(
        { body: { name: value.name.trim() } },
        { onSuccess: (collection) => onCreated(collection.id) },
      ),
  });

  return (
    <Modal
      open={open}
      onClose={onBack}
      onClosed={onClosed}
      title="Create New Collection"
      subtitle="Give your collection a name"
      dismissible
      busy={createMutation.isPending}
      actions={[
        {
          label: "Create collection",
          variant: "primary",
          onClick: () => void form.handleSubmit(),
          loading: createMutation.isPending,
          loadingLabel: "Creating…",
        },
      ]}
    >
      <Form form={form}>
        <form.Field name="name">
          {(field) => (
            <TextField
              label="Name"
              placeholder="Casual weekend"
              maxLength={zCreateCollectionInputBody.shape.name.maxLength ?? undefined}
              // Also stops Enter from submitting a second create.
              disabled={createMutation.isPending}
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              error={field.state.meta.errors.at(0)?.message}
            />
          )}
        </form.Field>
      </Form>
    </Modal>
  );
}
