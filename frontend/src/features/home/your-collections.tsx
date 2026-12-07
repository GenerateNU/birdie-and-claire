import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { listCollectionsOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Box, EmptyState, ErrorState, Skeleton, TextLink } from "@/design-system";
import { HomeCollectionCard, homeCollectionCardSize } from "@/features/home/home-collection-card";
import { HomeSection } from "@/features/home/home-section";
import { RETRY_ONCE } from "@/features/home/retry-once";

const COLLECTION_COUNT = 3;

export function YourCollections() {
  return (
    <HomeSection
      title="Your collections"
      link={<TextLink to="/profile/collections">See all</TextLink>}
    >
      <YourCollectionsBody />
    </HomeSection>
  );
}

function YourCollectionsBody() {
  // GET /collections returns newest first.
  const { data, isError, isFetching, refetch } = useQuery({
    ...listCollectionsOptions({ query: { limit: COLLECTION_COUNT } }),
    ...RETRY_ONCE,
  });

  if (data === undefined && isFetching) {
    return (
      <Box role="status" aria-label="Loading your collections">
        <CollectionRow>
          {Array.from({ length: COLLECTION_COUNT }, (_, index) => (
            <li key={index}>
              <Skeleton className={homeCollectionCardSize} />
            </li>
          ))}
        </CollectionRow>
      </Box>
    );
  }

  if (isError || data === undefined) {
    return (
      <ErrorState
        message="Couldn't load your collections."
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={BookmarkSimpleIcon}
        title="No collections yet"
        description="Create a collection to organize your outfits"
      />
    );
  }

  return (
    <CollectionRow>
      {data.items.map((collection) => (
        <li key={collection.id} className="animate-fade-in">
          <HomeCollectionCard collection={collection} />
        </li>
      ))}
    </CollectionRow>
  );
}

function CollectionRow({ children }: { children: ReactNode }) {
  return <ul className="flex flex-wrap gap-xl">{children}</ul>;
}
