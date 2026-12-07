import { createFileRoute } from "@tanstack/react-router";

import { OutfitDetailsPage } from "@/features/outfits/outfit-details-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/outfits/$outfitId/")({
  head: () => ({ meta: [{ title: pageTitle("Outfit") }] }),
  component: OutfitDetailsRoute,
});

function OutfitDetailsRoute() {
  const { outfitId } = Route.useParams();

  return <OutfitDetailsPage outfitId={outfitId} />;
}
