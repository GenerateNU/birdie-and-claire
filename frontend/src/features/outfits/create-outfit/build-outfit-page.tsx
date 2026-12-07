import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useMemo } from "react";

import {
  createOutfitMutation,
  getOutfitQueryKey,
  listOutfitsInfiniteQueryKey,
} from "@/api/generated/@tanstack/react-query.gen";
import { useToast } from "@/design-system";
import {
  editorLoadState,
  OutfitEditor,
  type OutfitEditorSave,
} from "@/features/outfits/outfit-editor";
import type { Product } from "@/features/outfits/outfit-items";
import { outfitQueryOptions } from "@/features/outfits/outfit-query";
import { seedProductSchema } from "@/features/outfits/seed-product";

// Kept outside the component: the draft starts over whenever its products change reference.
const noProducts: Product[] = [];

const blankDetails = { name: "", description: "", tags: [] };

type BuildOutfitPageProps = {
  /** A saved outfit to start from. Without it the canvas starts empty. */
  base: string | undefined;
};

/** The editor for a new outfit: empty, seeded with a product, or copied from a saved outfit. */
export function BuildOutfitPage({ base }: BuildOutfitPageProps) {
  const seedState = useRouterState({ select: (state) => state.location.state.seedProduct });

  // Memoized so the draft doesn't reset each render; the state object only changes on navigation
  const seededProducts = useMemo(() => {
    // Missing or hand-edited state fails the parse and starts the canvas empty
    const seed = seedProductSchema.safeParse(seedState);

    return seed.success ? [seed.data] : noProducts;
  }, [seedState]);

  if (base === undefined) {
    return (
      <NewOutfitEditor
        initialProducts={seededProducts}
        details={blankDetails}
        requireChanges={false}
        suggestionsOutfitId={null}
      />
    );
  }

  return <FromBaseEditor baseId={base} />;
}

function FromBaseEditor({ baseId }: { baseId: string }) {
  const baseQuery = useQuery(outfitQueryOptions(baseId));

  const loadState = editorLoadState(baseQuery);

  if (loadState !== null || baseQuery.data === undefined) {
    return loadState;
  }

  const { products, name, description, tags } = baseQuery.data;

  return (
    <NewOutfitEditor
      initialProducts={products}
      details={{ name, description, tags }}
      requireChanges
      // Suggestions only need an outfit the user owns, so the base answers for the new one.
      suggestionsOutfitId={baseId}
    />
  );
}

type NewOutfitEditorProps = {
  initialProducts: Product[];
  details: { name: string; description: string; tags: string[] };
  requireChanges: boolean;
  suggestionsOutfitId: string | null;
};

/** The editor over a draft that becomes a new outfit when saved. */
function NewOutfitEditor({
  initialProducts,
  details,
  requireChanges,
  suggestionsOutfitId,
}: NewOutfitEditorProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const createMutation = useMutation({
    ...createOutfitMutation(),
    // Offline, the default mode pauses the save forever while the editor is inert; this fails fast.
    networkMode: "always",
    onSuccess: (created) => {
      queryClient.setQueryData(getOutfitQueryKey({ path: { id: created.id } }), created);
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });
    },
    onError: () =>
      toast.show({ message: "Couldn't save your outfit. Try again.", variant: "error" }),
  });

  function save({ values, productIds }: OutfitEditorSave, onSaved: (id: string) => void) {
    createMutation.mutate(
      { body: { ...values, product_ids: productIds } },
      { onSuccess: (created) => onSaved(created.id) },
    );
  }

  return (
    <OutfitEditor
      initialProducts={initialProducts}
      details={details}
      requireChanges={requireChanges}
      suggestionsOutfitId={suggestionsOutfitId}
      saving={createMutation.isPending}
      onSave={save}
    />
  );
}
