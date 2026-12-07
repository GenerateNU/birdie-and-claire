import { createFileRoute } from "@tanstack/react-router";

import { EditOutfitPage } from "@/features/outfits/edit-outfit-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/outfits/$outfitId/edit")({
  head: () => ({ meta: [{ title: pageTitle("Edit outfit") }] }),
  component: EditOutfitRoute,
});

function EditOutfitRoute() {
  const { outfitId } = Route.useParams();

  return <EditOutfitPage outfitId={outfitId} />;
}
