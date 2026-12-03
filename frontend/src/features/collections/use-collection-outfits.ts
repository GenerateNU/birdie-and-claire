import { useInfiniteQuery } from "@tanstack/react-query";

import { listCollectionOutfitsInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { OutfitResponse } from "@/api/generated/types.gen";
import {
  isCollectionNotFound,
  retryUnlessCollectionNotFound,
} from "@/features/collections/collection-query";
import { useLoadMore } from "@/lib/use-load-more";

// Same page size as the saved outfits list, which renders the same cards.
const PAGE_SIZE = 12;

type CollectionOutfitsFlow =
  | { status: "loading" }
  | { status: "collection-not-found" }
  | { status: "error"; retry: () => void }
  | {
      status: "loaded";
      outfits: OutfitResponse[];
      hasMore: boolean;
      loadMore: () => void;
      /** The message for a failed request for another page, or null. */
      loadMoreError: string | null;
      retryLoadMore: () => void;
    };

/** One collection's outfits, newest added first, a page at a time. */
export function useCollectionOutfits(collectionId: string): CollectionOutfitsFlow {
  const {
    data,
    error,
    isPending,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    refetch,
  } = useInfiniteQuery({
    ...listCollectionOutfitsInfiniteOptions({
      path: { id: collectionId },
      query: { limit: PAGE_SIZE },
    }),
    // Not usePagination: its empty first page param doesn't type-check against an endpoint with a
    // required path param, so this one starts from the path instead.
    initialPageParam: { path: { id: collectionId } },
    staleTime: 60_000,
    retry: retryUnlessCollectionNotFound,
    getNextPageParam: (lastPage) =>
      lastPage.has_more && lastPage.next_cursor !== null ? lastPage.next_cursor : undefined,
  });

  const loadMore = useLoadMore({ fetchNextPage, isFetchingNextPage, isFetchNextPageError });

  if (isPending) {
    return { status: "loading" };
  }

  // Before the data check: a refetch that finds the collection gone keeps the old pages in data.
  if (isCollectionNotFound(error)) {
    return { status: "collection-not-found" };
  }

  if (!data) {
    return { status: "error", retry: () => void refetch() };
  }

  return {
    status: "loaded",
    outfits: data.pages.flatMap((page) => page.items),
    hasMore: hasNextPage,
    loadMore,
    loadMoreError: isFetchNextPageError ? "Couldn't load more outfits." : null,
    retryLoadMore: () => void fetchNextPage(),
  };
}
