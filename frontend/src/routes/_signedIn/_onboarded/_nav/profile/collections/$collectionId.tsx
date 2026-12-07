import { createFileRoute } from "@tanstack/react-router";

import { CollectionPage } from "@/features/collections/collection-page";

export const Route = createFileRoute(
  "/_signedIn/_onboarded/_nav/profile/collections/$collectionId",
)({
  component: CollectionDetailRoute,
});

function CollectionDetailRoute() {
  const { collectionId } = Route.useParams();

  return <CollectionPage collectionId={collectionId} />;
}
