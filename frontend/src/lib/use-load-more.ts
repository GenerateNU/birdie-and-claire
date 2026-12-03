import { useCallback } from "react";

type InfiniteQueryFetchState = {
  fetchNextPage: () => void;
  isFetching: boolean;
  isFetchNextPageError: boolean;
};

/**
 * Asks an infinite query for its next page, unless it is already fetching or the last page request
 * failed. TanStack Query's fetchNextPage cancels a refetch that is still running, so asking during
 * the refetch after a removal would leave the removed item on screen. A load-more sentinel fires
 * again whenever this callback changes, so it picks up once the fetch ends, and without the error
 * wait a failed page would retry in a loop instead of waiting for the retry button.
 */
export function useLoadMore({
  fetchNextPage,
  isFetching,
  isFetchNextPageError,
}: InfiniteQueryFetchState) {
  return useCallback(() => {
    if (!isFetching && !isFetchNextPageError) {
      fetchNextPage();
    }
  }, [fetchNextPage, isFetching, isFetchNextPageError]);
}
