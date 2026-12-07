import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  listBirdieAndClaireProductsInfiniteOptions,
  listCurrentUserPiecesInfiniteQueryKey,
  updateCurrentUserPiecesMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  ItemCard,
  LoadMoreSentinel,
  SearchField,
  SidePanel,
  Skeleton,
  TabBar,
  Text,
} from "@/design-system";
import {
  catalogTabs,
  invalidateBirdieAndClaireCatalog,
  ownedCatalogFilter,
  type CatalogFilter,
} from "@/features/pieces/birdie-and-claire-catalog";
import {
  hasChanges,
  isAtAddLimit,
  isPicked,
  noChanges,
  pickedCount,
  pickedPieces,
  withPicked,
  type PieceSelection,
} from "@/features/pieces/piece-selection";
import {
  SEARCH_MAX_LENGTH,
  similarProductsHeading,
  isSearchPending,
  useProductSearch,
  useSearchedProductPages,
} from "@/features/pieces/product-search";
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";
import { useWarmEmbedder } from "@/lib/use-warm-embedder";

// The generated mutation options carry no key, so this names the picker's save for callers that
// need to know it is in flight, through useIsMutating.
export const saveOwnedPiecesMutationKey = ["save-owned-pieces"];

// Three rows of the four-column grid, and twelve of the panel's two.
const pageSize = 24;

type PiecePickerProps = {
  onSaved: () => void;
  /** Lays the picker out for phones and tablets: the tab bar stacked, the catalog's phone and
   * tablet grid, and the buttons stacked on a phone. Only onboarding sets it, so My Pieces keeps
   * its layout. */
  fitsPhones?: boolean;
};

/** Picks the catalog pieces the shopper owns and saves the change. Pieces they already own start
 * selected, and unselecting one removes it. Onboarding and My Pieces both open it in the Add Items modal. */
export function PiecePicker({ onSaved, fitsPhones = false }: PiecePickerProps) {
  const queryClient = useQueryClient();
  const [selection, setSelection] = useState<PieceSelection>(noChanges);
  const [showingSelectedItems, setShowingSelectedItems] = useState(false);
  const [tabValue, setTabValue] = useState(catalogTabs[0].value);
  const tab = catalogTabs.find((catalogTab) => catalogTab.value === tabValue) ?? catalogTabs[0];
  const [typedSearch, setTypedSearch] = useState("");
  const search = useProductSearch(typedSearch);
  useWarmEmbedder();

  const {
    data: ownedData,
    hasNextPage: hasMoreOwned,
    isFetching: isFetchingOwned,
    isFetchNextPageError: isOwnedPageError,
    fetchNextPage: fetchMoreOwned,
  } = usePagination(
    listBirdieAndClaireProductsInfiniteOptions({
      query: { ...ownedCatalogFilter, limit: pageSize },
    }),
  );

  const loadMoreOwned = useLoadMore({
    fetchNextPage: fetchMoreOwned,
    isFetching: isFetchingOwned,
    isFetchNextPageError: isOwnedPageError,
  });

  const ownedPieces = ownedData?.pages.flatMap((page) => page.items) ?? [];
  const ownedTotal = ownedData?.pages[0]?.total ?? 0;

  const saveMutation = useMutation({
    ...updateCurrentUserPiecesMutation(),
    mutationKey: saveOwnedPiecesMutationKey,
    // The owned list and the catalog's owned marks both change.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: listCurrentUserPiecesInfiniteQueryKey() }),
        invalidateBirdieAndClaireCatalog(queryClient),
      ]),
  });

  // A failed save's error is about the change that was sent, so it clears once that changes.
  function changeSelection(nextSelection: PieceSelection) {
    saveMutation.reset();
    setSelection(nextSelection);

    if (pickedCount(nextSelection, ownedTotal) === 0) {
      setShowingSelectedItems(false);
    }
  }

  function save() {
    // Pieces already owned and left as they are need no request, only the move on.
    if (!hasChanges(selection)) {
      onSaved();

      return;
    }

    // On mutate, not useMutation: TanStack skips it once the picker unmounts, so leaving mid-save
    // doesn't move the user on.
    saveMutation.mutate(
      {
        body: {
          add_product_ids: selection.added.map((product) => product.id),
          remove_product_ids: selection.removedIds,
        },
      },
      { onSuccess: onSaved },
    );
  }

  // Still saving while the caller moves on, so the button doesn't come back on in between.
  const saving = saveMutation.isPending || saveMutation.isSuccess;
  const atLimit = isAtAddLimit(selection);
  const selectedCount = pickedCount(selection, ownedTotal);
  // Changes with no picks left still save: unpicking every owned piece removes them all.
  const nothingToSave = !hasChanges(selection) && selectedCount === 0;

  return (
    <Box className="flex flex-col gap-lg">
      <TabBar
        tabs={catalogTabs}
        value={tab.value}
        onValueChange={setTabValue}
        disabled={saving}
        stackOnPhones={fitsPhones}
        trailing={
          <SearchField
            variant="bare"
            leadingIcon={MagnifyingGlassIcon}
            label="Search items"
            placeholder="Search items"
            value={typedSearch}
            onValueChange={setTypedSearch}
            maxLength={SEARCH_MAX_LENGTH}
            clipStart
            busy={isSearchPending(typedSearch, search)}
            className="w-full"
          />
        }
      >
        {/* A fixed height, so the modal keeps one size whichever tab is open, capped so the modal
            fits a short screen. A scroll box clips on every side, so the padding leaves room for the
            selected ring and hover outline outside the cards, and the negative margin keeps the grid
            where Figma puts it. */}
        <Box
          className={`scrollbar-thin -m-sm h-item-grid-fit overflow-y-auto p-sm ${fitsPhones ? "max-sm:h-item-grid-fit-phone" : ""}`}
        >
          <Catalog
            // Keyed by tab, so a new tab doesn't show the last tab's results while loading.
            key={tab.value}
            filter={tab.filter}
            search={search}
            isSelected={(product) => isPicked(selection, product)}
            onToggle={(product, pressed) =>
              changeSelection(withPicked(selection, product, pressed))
            }
            disabled={saving}
            atLimit={atLimit}
            markOwned={false}
            fitsPhones={fitsPhones}
          />
        </Box>
      </TabBar>
      {atLimit && (
        <Text
          variant="caption"
          role="status"
          className="animate-fade-in text-center text-secondary"
        >
          That's the most you can add at once.
        </Text>
      )}
      {/* Too wide side by side on a phone, so fitsPhones stacks them there with Add on top. */}
      <Box
        className={
          fitsPhones
            ? "flex flex-col-reverse gap-sm sm:flex-row sm:justify-end"
            : "flex justify-end gap-sm"
        }
      >
        <Button
          label={`${selectedCount} ${selectedCount === 1 ? "Item" : "Items"} Selected`}
          variant="secondary"
          disabled={selectedCount === 0 || saving}
          onClick={() => setShowingSelectedItems(true)}
        />
        <AddItemsButton saving={saving} nothingToSave={nothingToSave} onClick={save} />
      </Box>
      {/* The panel covers this footer, so the error shows in the panel while it is open. */}
      {saveMutation.isError && !showingSelectedItems && <SaveError />}
      <SidePanel
        open={showingSelectedItems}
        onClose={() => setShowingSelectedItems(false)}
        title={`${selectedCount} Selected ${selectedCount === 1 ? "Item" : "Items"}`}
        footer={
          <>
            <AddItemsButton saving={saving} nothingToSave={nothingToSave} onClick={save} />
            {saveMutation.isError && <SaveError />}
          </>
        }
      >
        <ul className="grid grid-cols-2 gap-lg">
          {pickedPieces(selection, ownedPieces).map((product) => (
            <li key={product.id} className="animate-fade-in">
              <ItemCard
                name={product.title}
                detail={product.owned ? "Owned" : undefined}
                src={product.image_url}
                size="sm"
                onRemove={() => changeSelection(withPicked(selection, product, false))}
                disabled={saving}
              />
            </li>
          ))}
          {hasMoreOwned && <LoadMoreSentinel as="li" onVisible={loadMoreOwned} />}
        </ul>
      </SidePanel>
    </Box>
  );
}

type AddItemsButtonProps = {
  saving: boolean;
  nothingToSave: boolean;
  onClick: () => void;
};

function AddItemsButton({ saving, nothingToSave, onClick }: AddItemsButtonProps) {
  return (
    <Button
      label="Add Items to Owned"
      loading={saving}
      loadingLabel="Saving…"
      disabled={nothingToSave}
      onClick={onClick}
    />
  );
}

function SaveError() {
  return (
    <Text variant="body" className="text-center text-error">
      Couldn't save your pieces. Try again.
    </Text>
  );
}

type CatalogProps = {
  filter: CatalogFilter;
  search: string | undefined;
  isSelected: (product: BirdieAndClaireProductResponse) => boolean;
  onToggle: (product: BirdieAndClaireProductResponse, pressed: boolean) => void;
  disabled: boolean;
  /** Only blocks new pieces: a selected card can still be unselected, and an owned one reselected. */
  atLimit: boolean;
  /** Labels the shopper's own pieces "Owned". Add Items leaves it off, since owned pieces start selected there. */
  markOwned: boolean;
  fitsPhones?: boolean;
};

const catalogLayouts = {
  // As many card widths as fit, so an iPad-width modal drops a column instead of overlapping cards.
  fixed: {
    grid: "grid grid-cols-[repeat(auto-fill,theme(width.item-md))] justify-between gap-lg",
    card: "md",
    skeleton: "h-item-md w-item-md",
  },
  fitsPhones: {
    grid: "grid grid-cols-2 gap-lg sm:grid-cols-4",
    card: "md-fluid",
    skeleton: "h-item-sm w-full sm:h-item-md sm:w-item-md sm:max-w-full",
  },
} as const;

/** One catalog tab's pieces as selectable cards, narrowed by search. Add Items and the occasion
 * flow's Style Birdie & Claire Items picker both use it. */
export function Catalog({
  filter,
  search,
  isSelected,
  onToggle,
  disabled,
  atLimit,
  markOwned,
  fitsPhones = false,
}: CatalogProps) {
  const layout = catalogLayouts[fitsPhones ? "fitsPhones" : "fixed"];

  const {
    data,
    isPending,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    refetch,
  } = useSearchedProductPages({ ...filter, q: search, limit: pageSize });

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  if (isPending) {
    return <CatalogLoading layout={layout} />;
  }

  if (!data) {
    return (
      <ErrorState
        message="Couldn't load the pieces."
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  const products = data.pages.flatMap((page) => page.items);

  // An empty placeholder is the last search's answer, not this one's.
  if (isPlaceholderData && products.length === 0) {
    return <CatalogLoading layout={layout} />;
  }

  if (products.length === 0) {
    return (
      <EmptyState
        title={
          search === undefined ? "No pieces in this category yet." : `No pieces match “${search}”.`
        }
      />
    );
  }

  const exactMatches = products.filter((product) => !product.similar);
  const similarProducts = products.filter((product) => product.similar);

  function card(product: BirdieAndClaireProductResponse) {
    const pressed = isSelected(product);

    return (
      <li key={product.id} className="animate-fade-in">
        <ItemCard
          name={product.title}
          detail={markOwned && product.owned ? "Owned" : undefined}
          src={product.image_url}
          size={layout.card}
          selection={{
            selected: pressed,
            onSelectedChange: (nextPressed) => onToggle(product, nextPressed),
          }}
          disabled={disabled || (atLimit && !pressed && !product.owned)}
        />
      </li>
    );
  }

  // While a new search runs, the last results stay, dimmed, so the picker shows it is working.
  return (
    <Box
      aria-busy={isPlaceholderData}
      className={`motion-safe:transition-opacity ${isPlaceholderData ? "opacity-disabled" : ""}`}
    >
      <ul className={layout.grid}>
        {exactMatches.map((product) => card(product))}
        {similarProducts.length > 0 && (
          <li className="col-span-full">
            <Text variant="caption" className="text-secondary">
              {similarProductsHeading("pieces", search, exactMatches.length > 0)}
            </Text>
          </li>
        )}
        {similarProducts.map((product) => card(product))}
        {hasNextPage && (
          <LoadMoreSentinel as="li" onVisible={loadMore} loading={isFetchingNextPage} />
        )}
      </ul>
      {isFetchNextPageError && (
        <ErrorState message="Couldn't load more pieces." onRetry={() => void fetchNextPage()} />
      )}
    </Box>
  );
}

type CatalogLoadingProps = {
  layout: (typeof catalogLayouts)[keyof typeof catalogLayouts];
};

function CatalogLoading({ layout }: CatalogLoadingProps) {
  return (
    <Box role="status" aria-label="Loading pieces" className={layout.grid}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
        <Box key={item} className="flex flex-col gap-xs">
          <Skeleton className={layout.skeleton} />
          <Skeleton className="h-sm w-3/4" />
        </Box>
      ))}
    </Box>
  );
}
