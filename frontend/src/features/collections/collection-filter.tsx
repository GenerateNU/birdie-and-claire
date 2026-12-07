import { useState } from "react";

import { listCollectionsInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import { ErrorState, FilterMenu } from "@/design-system";
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";

type CollectionFilterProps = {
  /** The collections the list is filtered to. Empty for all outfits. */
  collectionIds: string[];
  onCollectionIdsChange: (collectionIds: string[]) => void;
};

/** The Saved outfits Filter. It loads more collections as its list scrolls to the end. */
export function CollectionFilter({ collectionIds, onCollectionIdsChange }: CollectionFilterProps) {
  const {
    data,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
  } = usePagination(listCollectionsInfiniteOptions());

  const [selectingAll, setSelectingAll] = useState(false);

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  // Select all means every collection, so it loads the pages the menu hasn't scrolled to first.
  // cancelRefetch: false waits on a fetch already running instead of cancelling it. A failed page
  // selects nothing, and the menu's retry row shows.
  async function selectAllCollections() {
    let pages = data?.pages ?? [];
    let morePages = hasNextPage;

    setSelectingAll(true);

    try {
      while (morePages) {
        const result = await fetchNextPage({ cancelRefetch: false });

        if (result.isError) {
          return;
        }

        pages = result.data?.pages ?? pages;
        morePages = result.hasNextPage;
      }

      onCollectionIdsChange(pages.flatMap((page) => page.items).map((collection) => collection.id));
    } finally {
      setSelectingAll(false);
    }
  }

  // Checked with data, so a failed background refetch keeps the filter usable.
  if (data === undefined && isError) {
    return (
      <ErrorState
        message="Couldn't load your collections."
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  const collections = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <FilterMenu
      label="Filter"
      options={collections.map((collection) => ({
        value: collection.id,
        label: `${collection.name} (${collection.outfit_count})`,
      }))}
      selected={collectionIds}
      onSelectedChange={onCollectionIdsChange}
      onSelectAll={() => void selectAllCollections()}
      selectingAll={selectingAll}
      loadingMore={isFetchingNextPage}
      // Enabled while anything is checked, so a filter left on deleted collections can be cleared.
      disabled={collections.length === 0 && collectionIds.length === 0}
      onLoadMore={hasNextPage ? loadMore : undefined}
      onRetryLoadMore={isFetchNextPageError ? () => void fetchNextPage() : undefined}
    />
  );
}
