import { createFileRoute } from "@tanstack/react-router";

import { OutfitDetailsPage } from "@/features/outfits/outfit-details-page";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/outfits/$outfitId/")({
  component: OutfitDetailsRoute,
});

function OutfitDetailsRoute() {
  const { outfitId } = Route.useParams();

  return <OutfitDetailsPage outfitId={outfitId} />;
}
