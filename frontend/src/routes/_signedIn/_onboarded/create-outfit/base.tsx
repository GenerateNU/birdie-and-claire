import { createFileRoute } from "@tanstack/react-router";

import { BasePicker } from "@/features/outfits/create-outfit/base-picker";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/create-outfit/base")({
  head: () => ({ meta: [{ title: pageTitle("Pick a base") }] }),
  component: BasePicker,
});
