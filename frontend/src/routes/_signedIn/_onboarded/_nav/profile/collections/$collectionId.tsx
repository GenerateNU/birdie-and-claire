import { createFileRoute } from "@tanstack/react-router";

import { CollectionPage } from "@/features/collections/collection-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute(
  "/_signedIn/_onboarded/_nav/profile/collections/$collectionId",
)({
  head: () => ({ meta: [{ title: pageTitle("Collection") }] }),
  component: CollectionDetailRoute,
});

function CollectionDetailRoute() {
  const { collectionId } = Route.useParams();

  return <CollectionPage collectionId={collectionId} />;
}
