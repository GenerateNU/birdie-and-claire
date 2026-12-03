import { useCallback } from "react";

type NextPageState = {
  fetchNextPage: () => void;
  isFetching: boolean;
  isFetchNextPageError: boolean;
};

/**
 * Asks an infinite query for its next page, unless it is already fetching or the last page request
 * failed. Fetching covers a refresh too: asking for a page then cancels the refresh, so the list
 * would keep a piece or outfit that was just removed. A load-more sentinel fires again whenever this
 * callback changes, so it picks up once the fetch ends, and without the error wait a failed page
 * would retry in a loop instead of waiting for the retry button.
 */
export function useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError }: NextPageState) {
  return useCallback(() => {
    if (!isFetching && !isFetchNextPageError) {
      fetchNextPage();
    }
  }, [fetchNextPage, isFetching, isFetchNextPageError]);
}
