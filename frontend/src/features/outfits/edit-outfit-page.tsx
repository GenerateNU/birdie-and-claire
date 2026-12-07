import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getOutfitQueryKey,
  listOutfitsInfiniteQueryKey,
  suggestOutfitItemsQueryKey,
  updateOutfitMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { OutfitResponse, UpdateOutfitInputBody } from "@/api/generated/types.gen";
import { useToast } from "@/design-system";
import {
  editorLoadState,
  OutfitEditor,
  type OutfitEditorSave,
} from "@/features/outfits/outfit-editor";
import { outfitQueryOptions } from "@/features/outfits/outfit-query";
import { sameTags } from "@/features/outfits/outfit-tags";

type EditOutfitPageProps = {
  outfitId: string;
};

/** The editor over a saved outfit, once it has loaded. */
export function EditOutfitPage({ outfitId }: EditOutfitPageProps) {
  const outfitQuery = useQuery(outfitQueryOptions(outfitId));
  const loadState = editorLoadState(outfitQuery);

  if (loadState !== null || outfitQuery.data === undefined) {
    return loadState;
  }

  return <EditSavedOutfit outfitId={outfitId} outfit={outfitQuery.data} />;
}

type EditSavedOutfitProps = {
  outfitId: string;
  outfit: OutfitResponse;
};

/** The editor over a saved outfit, which saves the changes back to it. */
function EditSavedOutfit({ outfitId, outfit }: EditSavedOutfitProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const saveMutation = useMutation({
    ...updateOutfitMutation(),
    // Offline, the default mode pauses the save forever while the editor is inert; this fails fast.
    networkMode: "always",
    onSuccess: (saved) => {
      queryClient.setQueryData(getOutfitQueryKey({ path: { id: outfitId } }), saved);
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });
      // A slot's suggestions are ranked against the saved products, so a save changes them.
      void queryClient.invalidateQueries({
        queryKey: suggestOutfitItemsQueryKey({ path: { id: outfitId } }),
      });
    },
    onError: () =>
      toast.show({ message: "Couldn't save your outfit. Try again.", variant: "error" }),
  });

  function save(
    { values, productIds, productsChanged }: OutfitEditorSave,
    onSaved: (id: string) => void,
  ) {
    const body: UpdateOutfitInputBody = {};

    if (values.name !== outfit.name) {
      body.name = values.name;
    }

    if (values.description !== outfit.description) {
      body.description = values.description;
    }

    if (!sameTags(values.tags, outfit.tags)) {
      body.tags = values.tags;
    }

    if (productsChanged) {
      body.product_ids = productIds;
    }

    if (Object.keys(body).length === 0) {
      onSaved(outfitId);

      return;
    }

    saveMutation.mutate({ path: { id: outfitId }, body }, { onSuccess: () => onSaved(outfitId) });
  }

  return (
    <OutfitEditor
      initialProducts={outfit.products}
      details={outfit}
      requireChanges={false}
      suggestionsOutfitId={outfitId}
      saving={saveMutation.isPending}
      onSave={save}
    />
  );
}
