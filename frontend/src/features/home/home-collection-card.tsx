import type { CollectionSummaryResponse } from "@/api/generated/types.gen";
import { Box, CardImage, TextLink } from "@/design-system";

// Card, photo, and padding sizes come from Figma's Home frame; no tokens cover them
export const homeCollectionCardSize = "h-[10.625rem] w-[21.125rem]";

type HomeCollectionCardProps = {
  collection: CollectionSummaryResponse;
};

/** A collection on Home: its newest outfit beside the name, the outfit count, and an Open link. */
export function HomeCollectionCard({ collection }: HomeCollectionCardProps) {
  const [thumbnail = null] = collection.thumbnail_urls;
  const count = `${collection.outfit_count} ${collection.outfit_count === 1 ? "outfit" : "outfits"}`;

  return (
    <Box className={`relative flex border bg-card text-primary ${homeCollectionCardSize}`}>
      <Box className="w-[9.375rem] shrink-0 bg-surface">
        <CardImage src={thumbnail} fit="contain" className="size-full" />
      </Box>
      <Box className="flex min-w-0 flex-1 flex-col justify-between p-[1.125rem]">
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
