import { listOutfitsInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { OutfitResponse } from "@/api/generated/types.gen";
import {
  isCollectionNotFound,
  retryUnlessCollectionNotFound,
} from "@/features/collections/collection-query";
import { OUTFIT_LIST_PAGE_SIZE } from "@/features/outfits/saved-outfits";
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";

type SavedOutfitsLoaded = {
  status: "loaded";
  outfits: OutfitResponse[];
  /** Every outfit the list holds, counting pages not loaded yet. */
  total: number;
  hasMore: boolean;
  loadMore: () => void;
  /** The message for a failed request for another page, or null. */
  loadMoreError: string | null;
  retryLoadMore: () => void;
};

type SavedOutfitsFlow =
  | { status: "loading" }
  | { status: "collection-not-found" }
  | { status: "error"; message: string; retry: () => void }
  | SavedOutfitsLoaded;

/** The saved outfits in any of `collectionIds`, or every one when it is empty, newest first, a page
 * at a time. */
export function useSavedOutfits(collectionIds: string[]): SavedOutfitsFlow {
  const {
    data,
    error,
    isPending,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    refetch,
  } = usePagination({
    ...listOutfitsInfiniteOptions({
      // Left out rather than empty when unfiltered, so the unfiltered list has one cache entry.
      query: {
        limit: OUTFIT_LIST_PAGE_SIZE,
        collection_id: collectionIds.length > 0 ? collectionIds : undefined,
      },
    }),
    // The API answers 404 when a collection isn't the user's, and 422 for an ID that isn't a UUID or
    // for more than 100 IDs.
    retry: retryUnlessCollectionNotFound,
  });

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  if (isPending) {
    return { status: "loading" };
  }

  // Before the data check: a refetch that finds a collection gone keeps the old pages in data.
  if (isCollectionNotFound(error)) {
    return { status: "collection-not-found" };
  }

  if (!data) {
    return { status: "error", message: "Couldn't load your outfits.", retry: () => void refetch() };
  }

  return {
    status: "loaded",
    outfits: data.pages.flatMap((page) => page.items),
    total: data.pages[0].total,
    hasMore: hasNextPage,
    loadMore,
    loadMoreError: isFetchNextPageError ? "Couldn't load more outfits." : null,
    retryLoadMore: () => void fetchNextPage(),
  };
}
