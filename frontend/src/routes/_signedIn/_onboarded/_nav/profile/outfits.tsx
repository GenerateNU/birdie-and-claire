import { createFileRoute } from "@tanstack/react-router";

import { AllOutfitsPage } from "@/features/outfits/all-outfits-page";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/outfits")({
  component: AllOutfitsPage,
});
