import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/outfits")({
  // Coerced, because the router reads ?collection=123 as a number. Whatever the value, it goes to the
  // API, which rejects anything that isn't a collection ID, and the page shows "Collection not found".
  validateSearch: z.object({ collection: z.coerce.string().optional() }),
  component: OutfitsPage,
});

function OutfitsPage() {
  const { collection: collectionId } = Route.useSearch();

  return <AllOutfitsPage collectionId={collectionId} />;
}
