import { createFileRoute } from "@tanstack/react-router";

import { CollectionsPage } from "@/features/collections/collections-page";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/collections/")({
  head: () => ({ meta: [{ title: pageTitle("Collections") }] }),
  component: CollectionsPage,
});
