import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { Box, FilterMenu, Text } from "@/design-system";
import { catalogTabs } from "@/features/pieces/birdie-and-claire-catalog";
import { OwnedPieces } from "@/features/pieces/owned-pieces";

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
  const navigate = useNavigate();
  const categoryTab = catalogTabs.find((tab) => tab.value === category);

  return (
    <>
      <Box className="mb-lg flex items-center justify-between gap-md">
        <Text variant="heading">Pieces I Own</Text>
        <FilterMenu
          label="Filter"
          options={catalogTabs}
          value={category ?? null}
          onValueChange={(nextCategory) =>
            void navigate({
              to: "/profile/pieces",
              search: nextCategory === null ? {} : { category: nextCategory },
            })
          }
        />
      </Box>
      <OwnedPieces filter={categoryTab?.filter} />
    </>
  );
}
