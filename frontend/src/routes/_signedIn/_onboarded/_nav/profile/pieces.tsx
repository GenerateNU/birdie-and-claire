import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { catalogTabs } from "@/features/pieces/birdie-and-claire-catalog";
import { OwnedPiecesPage } from "@/features/pieces/owned-pieces-page";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/pieces")({
  validateSearch: z.object({
    // Caught, so a category no tab has shows every piece. That includes ?category=123, which the
    // router reads as a number.
    category: z
      .enum(catalogTabs.map((tab) => tab.value))
      .optional()
      .catch(undefined),
  }),
  component: PiecesPage,
});

function PiecesPage() {
  const { category } = Route.useSearch();

  return <OwnedPiecesPage category={category} />;
}
