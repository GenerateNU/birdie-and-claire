import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";
import { repeatedSearchParam } from "@/lib/search-params";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/outfits")({
  validateSearch: z.object({
    // Coerced, because the router reads ?collection=123 as a number. Whatever the value, it goes to
    // the API, which rejects anything that isn't one of the user's collections, and the page shows
    // that a chosen collection no longer exists.
    collection: repeatedSearchParam(z.coerce.string()),
  }),
  component: OutfitsPage,
});

function OutfitsPage() {
  const { collection: collectionIds } = Route.useSearch();

  return <AllOutfitsPage collectionIds={collectionIds} />;
}
