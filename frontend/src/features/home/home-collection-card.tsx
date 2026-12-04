import type { CollectionSummaryResponse } from "@/api/generated/types.gen";
import { Box, CardImage, TextLink } from "@/design-system";

// Shared with the loading skeleton, so the row doesn't move when the collections arrive.
export const homeCollectionCardSize = "h-home-collection w-home-collection";

type HomeCollectionCardProps = {
  collection: CollectionSummaryResponse;
};

/** A collection on Home: its newest outfit beside the name, the outfit count, and an Open link. */
export function HomeCollectionCard({ collection }: HomeCollectionCardProps) {
  const [thumbnail = null] = collection.thumbnail_urls;
  const count = `${collection.outfit_count} ${collection.outfit_count === 1 ? "outfit" : "outfits"}`;

  return (
    <Box className={`relative flex border bg-card text-primary ${homeCollectionCardSize}`}>
      <Box className="w-home-collection-photo shrink-0 bg-surface">
        <CardImage src={thumbnail} fit="contain" className="size-full" />
      </Box>
      <Box className="flex min-w-0 flex-1 flex-col justify-between p-home-collection-text">
        <Box className="flex flex-col gap-xxs">
          {/* Not Text: its label-l-strong variant is uppercase, and Figma shows the name as typed. */}
          <Box className="truncate text-label-l-strong">{collection.name}</Box>
          <Box className="text-body-s text-secondary">{count}</Box>
        </Box>
        {/* after:inset-0 makes the whole card clickable without nesting links */}
        <TextLink
          to="/profile/collections/$collectionId"
          params={{ collectionId: collection.id }}
          aria-label={`Open ${collection.name}`}
          className="self-start after:absolute after:inset-0"
        >
          Open
        </TextLink>
      </Box>
    </Box>
  );
}
