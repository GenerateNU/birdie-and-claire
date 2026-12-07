import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { zProductCategory } from "@/api/generated/zod.gen";
import { OwnedPiecesPage } from "@/features/pieces/owned-pieces-page";
import { repeatedSearchParam } from "@/lib/search-params";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/profile/pieces")({
  validateSearch: z.object({
    // A category the API doesn't have is dropped, so on its own it shows every piece.
    category: repeatedSearchParam(zProductCategory),
  }),
  component: PiecesPage,
});

function PiecesPage() {
  const { category: categories } = Route.useSearch();

  return <OwnedPiecesPage categories={categories} />;
}
