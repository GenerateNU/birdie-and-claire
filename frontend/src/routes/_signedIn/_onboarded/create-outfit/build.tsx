import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { BuildOutfitPage } from "@/features/outfits/create-outfit/build-outfit-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/create-outfit/build")({
  head: () => ({ meta: [{ title: pageTitle("Create new outfit") }] }),
  // `base` is a saved outfit to start from. Without it the canvas starts empty.
  validateSearch: z.object({ base: z.string().optional() }),
  component: BuildOutfitRoute,
});

function BuildOutfitRoute() {
  const { base } = Route.useSearch();

  return <BuildOutfitPage base={base} />;
}
