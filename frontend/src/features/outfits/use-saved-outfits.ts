import { listOutfitsInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { OutfitResponse } from "@/api/generated/types.gen";
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";

// 12 fills whole rows at 2, 3, 4 and 6 columns. Each outfit costs one garment cut-out per product,
// so pages stay small.
const PAGE_SIZE = 12;

type SavedOutfitsLoaded = {
  status: "loaded";
  outfits: OutfitResponse[];
  /** Every saved outfit, counting pages not loaded yet. */
  total: number;
  hasMore: boolean;
  loadMore: () => void;
  /** The message for a failed request for another page, or null. */
  loadMoreError: string | null;
  retryLoadMore: () => void;
};

type SavedOutfitsFlow =
  | { status: "loading" }
  | { status: "error"; message: string; retry: () => void }
  | SavedOutfitsLoaded;

export function useSavedOutfits(): SavedOutfitsFlow {
  const { data, isPending, fetchNextPage, hasNextPage, isFetching, isFetchNextPageError, refetch } =
    usePagination(listOutfitsInfiniteOptions({ query: { limit: PAGE_SIZE } }));

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  if (isPending) {
    return { status: "loading" };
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
