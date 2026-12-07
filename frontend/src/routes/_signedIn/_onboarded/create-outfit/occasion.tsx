import { createFileRoute } from "@tanstack/react-router";

import { CreateOutfitFlow } from "@/features/outfits/create-outfit/create-outfit-flow";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/create-outfit/occasion")({
  head: () => ({ meta: [{ title: pageTitle("Style an occasion") }] }),
  component: CreateOutfitFlow,
});
