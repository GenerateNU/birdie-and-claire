import { useCallback } from "react";

type NextPageState = {
  fetchNextPage: () => void;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
};

/**
 * Asks an infinite query for its next page, unless one is already loading or the last request
 * failed. A load-more sentinel fires again whenever its list rebuilds, so without that wait a failed
 * page would retry in a loop instead of waiting for the retry button.
 */
export function useLoadMore({
  fetchNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
}: NextPageState) {
  return useCallback(() => {
    if (!isFetchingNextPage && !isFetchNextPageError) {
      fetchNextPage();
    }
  }, [fetchNextPage, isFetchingNextPage, isFetchNextPageError]);
}
