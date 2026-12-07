import { createFileRoute } from "@tanstack/react-router";

import { CreateOutfitChooser } from "@/features/outfits/create-outfit/chooser";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/create-outfit/")({
  head: () => ({ meta: [{ title: pageTitle("Create new outfit") }] }),
  component: CreateOutfitChooser,
});
