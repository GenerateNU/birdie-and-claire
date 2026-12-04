import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  CoatHangerIcon,
  MagnifyingGlassIcon,
  SparkleIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { suggestOutfitItemsOptions } from "@/api/generated/@tanstack/react-query.gen";
import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  ItemCard,
  LoadMoreSentinel,
  SearchField,
  Skeleton,
  Tabs,
  Text,
} from "@/design-system";
import { SLOT_NAMES, type Product, type ProductSlot } from "@/features/outfits/outfit-items";
import {
  matchesSearch,
  SEARCH_MAX_LENGTH,
  similarProductsHeading,
  useProductSearch,
  useSearchedProductPages,
} from "@/features/pieces/product-search";
import { useLoadMore } from "@/lib/use-load-more";
import { useWarmEmbedder } from "@/lib/use-warm-embedder";

/** The spot being swapped, or null when the picker fills an empty slot. */
type PickerSpot = { original: Product; currentProductId: string };

type SlotPickerProps = {
  slot: ProductSlot;
  spot: PickerSpot | null;
  /** The outfit to ask for suggestions, or null for a draft with no saved outfit behind it. */
  suggestionsOutfitId: string | null;
  /** Products held by the draft's other spots, which can't be picked again. */
  takenProductIds: Set<string>;
  onPick: (product: Product) => void;
  onBack: () => void;
};

type PickerTab = "suggested" | "owned" | "catalog";

const TAB_ICONS: Record<PickerTab, Icon> = {
  suggested: SparkleIcon,
  owned: CoatHangerIcon,
  catalog: ArrowSquareOutIcon,
};

function tabLabel(tab: PickerTab, slot: ProductSlot): string {
  switch (tab) {
    case "suggested":
      return "Suggested";
    case "owned": {
      const { plural } = SLOT_NAMES[slot];

      return `${plural.charAt(0).toUpperCase()}${plural.slice(1)} you own`;
    }

    case "catalog":
      return "B&C catalog";
  }
}

const SUGGESTION_LIMIT = 30;

// The list for a spot should hold still while the user picks from it.
const SUGGESTIONS_STALE_MS = 5 * 60 * 1000;

const PAGE_SIZE = 24;

/** Picks a product for one slot of the outfit: a swap for a filled spot, or an add for an empty slot. */
export function SlotPicker({
  slot,
  spot,
  suggestionsOutfitId,
  takenProductIds,
  onPick,
  onBack,
}: SlotPickerProps) {
  const tabs: PickerTab[] =
    suggestionsOutfitId === null ? ["owned", "catalog"] : ["suggested", "owned", "catalog"];

  // Adding to an empty slot makes the product its spot's original, and the picker stays open on
  // that spot. Suggestions stay on the slot's list until the user opens a different spot, so the
  // list they picked from doesn't change.
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const suggestionsFor: SuggestionsFor =
    spot === null || spot.original.id === addedProductId ? { slot } : { original: spot.original };

  function pick(product: Product) {
    if (spot === null) {
      setAddedProductId(product.id);
    }

    onPick(product);
  }

  const [tab, setTab] = useState<PickerTab>(suggestionsOutfitId === null ? "catalog" : "suggested");
  const [typedSearch, setTypedSearch] = useState("");
  const search = useProductSearch(typedSearch);
  useWarmEmbedder();
  const { title, plural } = SLOT_NAMES[slot];
  const currentProductId = spot?.currentProductId ?? null;

  return (
    <Box className="flex h-full min-h-0 flex-col gap-md">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Button
          label="Outfit"
          variant="ghost"
          size="sm"
          leadingIcon={ArrowLeftIcon}
          onClick={onBack}
          className="justify-self-start"
        />
        <Text variant="subheading">
          {spot === null ? "Add" : "Edit"} {title}
        </Text>
        <Text variant="caption" className="justify-self-end text-secondary">
          Click an item to {spot === null ? "add" : "swap"}
        </Text>
      </header>
      <SearchField
        label={`Search ${plural}`}
        placeholder={`Search ${plural}`}
        value={typedSearch}
        onValueChange={setTypedSearch}
        maxLength={SEARCH_MAX_LENGTH}
        leadingIcon={MagnifyingGlassIcon}
      />
      <Tabs
        tabs={tabs.map((value) => ({
          value,
          label: tabLabel(value, slot),
          icon: TAB_ICONS[value],
        }))}
        value={tab}
        onValueChange={setTab}
        disabled={false}
      >
        {tab === "suggested" && suggestionsOutfitId !== null && (
          <SuggestedItems
            outfitId={suggestionsOutfitId}
            suggestionsFor={suggestionsFor}
            search={search}
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPick={pick}
          />
        )}
        {tab === "owned" && (
          <SlotProducts
            slot={slot}
            list="owned"
            search={search}
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPick={pick}
          />
        )}
        {tab === "catalog" && (
          <SlotProducts
            slot={slot}
            list="catalog"
            search={search}
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPick={pick}
          />
        )}
      </Tabs>
    </Box>
  );
}

/** Products like a spot's original item, or products for a slot that go with the saved outfit. */
type SuggestionsFor = { original: Product } | { slot: ProductSlot };

type SuggestedItemsProps = {
  outfitId: string;
  suggestionsFor: SuggestionsFor;
  search: string | undefined;
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPick: (product: Product) => void;
};

function SuggestedItems({
  outfitId,
  suggestionsFor,
  search,
  currentProductId,
  takenProductIds,
  onPick,
}: SuggestedItemsProps) {
  // Asked about the original item or the slot, not the current pick, so the list doesn't change as the user swaps.
  const suggestionsQuery = useQuery({
    ...suggestOutfitItemsOptions({
      path: { id: outfitId },
      query:
        "slot" in suggestionsFor
          ? { slot: suggestionsFor.slot, limit: SUGGESTION_LIMIT }
          : { product_id: [suggestionsFor.original.id], limit: SUGGESTION_LIMIT },
    }),
    staleTime: SUGGESTIONS_STALE_MS,
    refetchOnWindowFocus: false,
  });

  if (suggestionsQuery.isPending) {
    return <ItemsLoading label="Loading suggestions" />;
  }

  // Checked rather than isError, so a failed background refetch keeps the suggestions on screen.
  if (suggestionsQuery.data === undefined) {
    return (
      <ErrorState
        message="Couldn't load suggestions."
        onRetry={() => void suggestionsQuery.refetch()}
      />
    );
  }

  // Already loaded, so searched here rather than by the API.
  const suggestions = (
    "slot" in suggestionsFor
      ? suggestionsQuery.data.slot_suggestions
      : (suggestionsQuery.data.suggestions[suggestionsFor.original.id] ?? [])
  ).filter((product) => search === undefined || matchesSearch(product, search));

  // The original always leads, so the user can swap back to it.
  const products =
    "original" in suggestionsFor ? [suggestionsFor.original, ...suggestions] : suggestions;

  return (
    <ItemGrid
      products={products.filter((product) => !takenProductIds.has(product.id))}
      currentProductId={currentProductId}
      emptyTitle={search === undefined ? "No suggestions yet" : `No suggestions match “${search}”`}
      onPick={onPick}
    />
  );
}

type ProductList = "owned" | "catalog";

type ProductListCopy = {
  loading: string;
  loadError: string;
  loadMoreError: string;
  /** The line under each card's name. */
  detail?: string;
  empty: (plural: string) => string;
  noMatch: (plural: string, search: string) => string;
  /** When every product the list holds is already in the outfit. */
  allTaken: (plural: string) => string;
};

const PRODUCT_LIST_COPY: Record<ProductList, ProductListCopy> = {
  owned: {
    loading: "Loading your pieces",
    loadError: "Couldn't load your pieces.",
    loadMoreError: "Couldn't load more of your pieces.",
    detail: "You own this",
    empty: (plural) => `You don't have any ${plural} in your pieces yet`,
    noMatch: (plural, search) => `None of your ${plural} match “${search}”`,
    allTaken: (plural) => `All your ${plural} are already in this outfit`,
  },
  catalog: {
    loading: "Loading the catalog",
    loadError: "Couldn't load the catalog.",
    loadMoreError: "Couldn't load more of the catalog.",
    empty: () => "Nothing in the catalog for this slot yet",
    noMatch: (plural, search) => `No ${plural} in the catalog match “${search}”`,
    allTaken: (plural) => `All the catalog's ${plural} are already in this outfit`,
  },
};

function emptyListTitle(
  copy: ProductListCopy,
  plural: string,
  loadedCount: number,
  search: string | undefined,
): string {
  if (loadedCount > 0) {
    return copy.allTaken(search === undefined ? plural : `matching ${plural}`);
  }

  return search === undefined ? copy.empty(plural) : copy.noMatch(plural, search);
}

type SlotProductsProps = {
  slot: ProductSlot;
  list: ProductList;
  search: string | undefined;
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPick: (product: Product) => void;
};

/** A slot's Birdie & Claire products, a page at a time: the whole catalog, or only the shopper's own. */
function SlotProducts({
  slot,
  list,
  search,
  currentProductId,
  takenProductIds,
  onPick,
}: SlotProductsProps) {
  const copy = PRODUCT_LIST_COPY[list];

  const {
    data,
    isPending,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    refetch,
  } = useSearchedProductPages({
    slot: [slot],
    owned_only: list === "owned",
    q: search,
    limit: PAGE_SIZE,
  });

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  if (isPending) {
    return <ItemsLoading label={copy.loading} />;
  }

  if (data === undefined) {
    return <ErrorState message={copy.loadError} onRetry={() => void refetch()} />;
  }

  const loaded = data.pages.flatMap((page) => page.items);
  const products = loaded.filter((product) => !takenProductIds.has(product.id));

  // An empty placeholder is the last search's answer, not this one's.
  if (isPlaceholderData && products.length === 0) {
    return <ItemsLoading label={copy.loading} />;
  }

  const { plural } = SLOT_NAMES[slot];
  const exactMatches = products.filter((product) => !product.similar);
  const similarProducts = products.filter((product) => product.similar);

  return (
    <>
      <ItemGrid
        products={exactMatches}
        similar={{
          // Exact matches already in the outfit still matched, so the heading doesn't say none did.
          heading: similarProductsHeading(
            plural,
            search,
            loaded.some((product) => !product.similar),
          ),
          products: similarProducts,
        }}
        detail={copy.detail}
        currentProductId={currentProductId}
        emptyTitle={emptyListTitle(copy, plural, loaded.length, search)}
        onLoadMore={hasNextPage ? loadMore : undefined}
        onPick={onPick}
      />
      {isFetchNextPageError && (
        <ErrorState
          message={copy.loadMoreError}
          onRetry={() => void fetchNextPage()}
          retryLabel="Retry"
        />
      )}
    </>
  );
}

type ItemGridProps = {
  products: Product[];
  /** Shown after products, under the heading, when there are any. */
  similar?: { heading: string; products: Product[] };
  detail?: string;
  currentProductId: string | null;
  emptyTitle: string;
  /** Set while more pages remain; called when the end of the grid scrolls into view. */
  onLoadMore?: () => void;
  onPick: (product: Product) => void;
};

function ItemGrid({
  products,
  similar,
  detail,
  currentProductId,
  emptyTitle,
  onLoadMore,
  onPick,
}: ItemGridProps) {
  const similarProducts = similar?.products ?? [];

  // A page whose products were all taken can be empty while later pages still have some.
  if (products.length === 0 && similarProducts.length === 0 && onLoadMore === undefined) {
    return <EmptyState title={emptyTitle} />;
  }

  function card(product: Product) {
    return (
      <li key={product.id}>
        <ItemCard
          name={product.title}
          detail={detail}
          src={product.image_url}
          bcStamp={product.source === "birdie_and_claire"}
          size="sm"
          selection={{
            selected: product.id === currentProductId,
            onSelectedChange: (selected) => {
              if (selected) {
                onPick(product);
              }
            },
          }}
        />
      </li>
    );
  }

  return (
    <ul className="flex flex-wrap gap-md p-card-hover">
      {products.map((product) => card(product))}
      {similar !== undefined && similarProducts.length > 0 && (
        <li className="w-full">
          <Text variant="caption" className="text-secondary">
            {similar.heading}
          </Text>
        </li>
      )}
      {similarProducts.map((product) => card(product))}
      {onLoadMore && <LoadMoreSentinel as="li" onVisible={onLoadMore} />}
    </ul>
  );
}

function ItemsLoading({ label }: { label: string }) {
  return (
    <Box role="status" aria-label={label} className="flex flex-wrap gap-md p-card-hover">
      {[0, 1, 2, 3].map((item) => (
        <Skeleton key={item} className="h-item-sm w-item-sm" />
      ))}
    </Box>
  );
}
