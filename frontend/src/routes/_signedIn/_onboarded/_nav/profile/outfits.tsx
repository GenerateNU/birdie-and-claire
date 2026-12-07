import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";
import { repeatedSearchParam } from "@/lib/search-params";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/outfits")({
  validateSearch: z.object({
    // A value that isn't a UUID is dropped, so on its own it shows every outfit. A UUID that isn't
    // one of the user's collections reaches the API, which matches nothing to it.
    collection: repeatedSearchParam(z.uuid()),
  }),
  component: OutfitsPage,
});

function OutfitsPage() {
  const { collection: collectionIds } = Route.useSearch();

  return <AllOutfitsPage collectionIds={collectionIds} />;
}
