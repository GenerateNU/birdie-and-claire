import { createFileRoute } from "@tanstack/react-router";

import { CollectionsPage } from "@/features/collections/collections-page";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/collections/")({
  component: CollectionsPage,
});
