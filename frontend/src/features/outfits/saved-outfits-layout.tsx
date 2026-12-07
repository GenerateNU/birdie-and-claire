import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { listCollectionsOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Box, Tabs, Text } from "@/design-system";
import { useSavedOutfits } from "@/features/outfits/use-saved-outfits";

type SavedOutfitsTab = "all" | "collections";

type SavedOutfitsLayoutProps = {
  active: SavedOutfitsTab;
  /** Buttons for the right of the heading. */
  actions?: ReactNode;
  children: ReactNode;
};

/** The Saved Outfits heading and tab strip. Each tab is its own route, so a tab change navigates. */
export function SavedOutfitsLayout({ active, actions, children }: SavedOutfitsLayoutProps) {
  const navigate = useNavigate();
  const saved = useSavedOutfits([]);

  // The same first page the Collections tab lists, so the count matches the cards it shows.
  const collectionCountQuery = useQuery({
    ...listCollectionsOptions(),
    select: (page) => page.items.length,
  });

  const tabs: { label: string; value: SavedOutfitsTab }[] = [
    { label: tabLabel("All", saved.status === "loaded" ? saved.total : undefined), value: "all" },
    { label: tabLabel("Collections", collectionCountQuery.data), value: "collections" },
  ];

  return (
    <>
      <Box className="mb-lg flex items-center justify-between gap-md">
        <Text variant="heading-l" className="max-md:text-heading-m">
          Saved Outfits
        </Text>
        {actions}
      </Box>
      <Tabs
        tabs={tabs}
        value={active}
        disabled={false}
        onValueChange={(tab) =>
          void navigate({ to: tab === "all" ? "/profile/outfits" : "/profile/collections" })
        }
      >
        <Box className="pt-md">{children}</Box>
      </Tabs>
    </>
  );
}

// "(…)" holds the count's place while it loads, so the tabs don't shift when it arrives.
function tabLabel(label: string, count: number | undefined) {
  return `${label} (${count ?? "…"})`;
}
