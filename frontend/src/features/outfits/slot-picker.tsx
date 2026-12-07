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
import type { ListBirdieAndClaireProductsData } from "@/api/generated/types.gen";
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
import {
  cardFilter,
  outfitCard,
  type OutfitCard,
  type Product,
} from "@/features/outfits/outfit-items";
import {
  matchesSearch,
  SEARCH_MAX_LENGTH,
  similarProductsHeading,
  isSearchPending,
  useProductSearch,
  useSearchedProductPages,
} from "@/features/pieces/product-search";
import { useDelayedFlag } from "@/lib/use-delayed-flag";
import { useLoadMore } from "@/lib/use-load-more";
import { useWarmEmbedder } from "@/lib/use-warm-embedder";

/** The spot being swapped, or null when the picker fills an empty card. */
type PickerSpot = { original: Product; currentProductId: string };

type SlotPickerProps = {
  card: OutfitCard;
  spot: PickerSpot | null;
  /** The outfit to ask for suggestions, or null for a draft with no saved outfit behind it. */
  suggestionsOutfitId: string | null;
  /** Products held by the draft's other spots, which can't be picked again. */
  takenProductIds: Set<string>;
  onPick: (product: Product) => void;
  onRemove: (originId: string) => void;
  onBack: () => void;
};

type PickerTab = "suggested" | "owned" | "catalog";

const TAB_ICONS: Record<PickerTab, Icon> = {
  suggested: SparkleIcon,
  owned: CoatHangerIcon,
  catalog: ArrowSquareOutIcon,
};

function tabLabel(tab: PickerTab, card: OutfitCard): string {
  switch (tab) {
    case "suggested":
      return "Suggested";
    case "owned": {
      const { plural } = outfitCard(card);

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

/** The query behind a card's owned or catalog list. The editor's help tour reads the same one, so
 * its demo shows pieces the picker lists. */
export function slotProductsQuery(
  card: OutfitCard,
  list: ProductList,
  search: string | undefined,
): ListBirdieAndClaireProductsData["query"] {
  const filter = cardFilter(card);

  return {
    ...filter,
    slot: [filter.slot],
    owned_only: list === "owned",
    q: search,
    limit: PAGE_SIZE,
  };
}

/** Picks a product for one card of the outfit: a swap for a filled spot, or an add for an empty card. */
export function SlotPicker({
  card,
  spot,
  suggestionsOutfitId,
  takenProductIds,
  onPick,
  onRemove,
  onBack,
}: SlotPickerProps) {
  const tabs: PickerTab[] =
    suggestionsOutfitId === null ? ["owned", "catalog"] : ["suggested", "owned", "catalog"];

  // Adding to an empty card makes the product its spot's original, and the picker stays open on
  // that spot. Suggestions stay on the card's list until the user opens a different spot, so the
  // list they picked from doesn't change.
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const suggestionsFor: SuggestionsFor =
    spot === null || spot.original.id === addedProductId ? { card } : { original: spot.original };

  function pick(product: Product) {
    if (spot === null) {
      setAddedProductId(product.id);
    }

    onPick(product);
  }

  // Only the spot's current product shows as picked, so unpicking means taking it out of the outfit.
  function changePicked(product: Product, picked: boolean) {
    if (picked) {
      pick(product);
    } else if (spot !== null) {
      onRemove(spot.original.id);
    }
  }

  const [tab, setTab] = useState<PickerTab>(suggestionsOutfitId === null ? "catalog" : "suggested");
  const [typedSearch, setTypedSearch] = useState("");
  const search = useProductSearch(typedSearch);
  useWarmEmbedder();
  const { title, plural } = outfitCard(card);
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
          Select an item to {spot === null ? "add" : "swap"}
        </Text>
      </header>
      <SearchField
        label={`Search ${plural}`}
        placeholder={`Search ${plural}`}
        value={typedSearch}
        onValueChange={setTypedSearch}
        maxLength={SEARCH_MAX_LENGTH}
        leadingIcon={MagnifyingGlassIcon}
        // The search waits for typing to pause, so the field shows it has heard the keystrokes.
        busy={isSearchPending(typedSearch, search)}
      />
      <Tabs
        tabs={tabs.map((value) => ({
          value,
          label: tabLabel(value, card),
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
            onPickedChange={changePicked}
          />
        )}
        {tab !== "suggested" && (
          <SlotProducts
            key={tab}
            card={card}
            list={tab}
            search={search}
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPickedChange={changePicked}
          />
        )}
      </Tabs>
    </Box>
  );
}

/** Products like a spot's original item, or products for a card that go with the saved outfit. */
type SuggestionsFor = { original: Product } | { card: OutfitCard };

type SuggestedItemsProps = {
  outfitId: string;
  suggestionsFor: SuggestionsFor;
  search: string | undefined;
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPickedChange: (product: Product, picked: boolean) => void;
};

function SuggestedItems({
  outfitId,
  suggestionsFor,
  search,
  currentProductId,
  takenProductIds,
  onPickedChange,
}: SuggestedItemsProps) {
  // Asked about the original item or the card, not the current pick, so the list doesn't change as the user swaps.
  const suggestionsQuery = useQuery({
    ...suggestOutfitItemsOptions({
      path: { id: outfitId },
      query:
        "card" in suggestionsFor
          ? { ...cardFilter(suggestionsFor.card), limit: SUGGESTION_LIMIT }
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
    "card" in suggestionsFor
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
      onPickedChange={onPickedChange}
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
    detail: "Birdie & Claire",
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
  card: OutfitCard;
  list: ProductList;
  search: string | undefined;
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPickedChange: (product: Product, picked: boolean) => void;
};

/** A card's Birdie & Claire products, a page at a time: the whole catalog, or only the shopper's own. */
function SlotProducts({
  card,
  list,
  search,
  currentProductId,
  takenProductIds,
  onPickedChange,
}: SlotProductsProps) {
  const copy = PRODUCT_LIST_COPY[list];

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
  } = useSearchedProductPages(slotProductsQuery(card, list, search));

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });
  const slowSearch = useDelayedFlag(isPlaceholderData, SLOW_SEARCH_MS);

  if (isPending) {
    return <ItemsLoading label={copy.loading} />;
  }

  if (data === undefined) {
    return (
      <ErrorState message={copy.loadError} onRetry={() => void refetch()} retrying={isFetching} />
    );
  }

  const loaded = data.pages.flatMap((page) => page.items);
  const products = loaded.filter((product) => !takenProductIds.has(product.id));

  // An empty placeholder is the last search's answer, not this one's.
  if (isPlaceholderData && products.length === 0) {
    return <ItemsLoading label={copy.loading} />;
  }

  const { plural } = outfitCard(card);
  const exactMatches = products.filter((product) => !product.similar);
  const similarProducts = products.filter((product) => product.similar);

  // While a new search runs, the last results stay, dimmed, so the picker shows it is working.
  return (
    <Box
      aria-busy={isPlaceholderData}
      className={`motion-safe:transition-opacity ${isPlaceholderData ? "opacity-disabled" : ""}`}
    >
      {slowSearch && <SlowSearchNote />}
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
        loadingMore={isFetchingNextPage}
        onPickedChange={onPickedChange}
      />
      {isFetchNextPageError && (
        <ErrorState message={copy.loadMoreError} onRetry={() => void fetchNextPage()} />
      )}
    </Box>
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
  loadingMore?: boolean;
  onPickedChange: (product: Product, picked: boolean) => void;
};

function ItemGrid({
  products,
  similar,
  detail,
  currentProductId,
  emptyTitle,
  onLoadMore,
  loadingMore = false,
  onPickedChange,
}: ItemGridProps) {
  const similarProducts = similar?.products ?? [];

  // A page whose products were all taken can be empty while later pages still have some.
  if (products.length === 0 && similarProducts.length === 0 && onLoadMore === undefined) {
    return <EmptyState title={emptyTitle} />;
  }

  function card(product: Product) {
    return (
      <li key={product.id} className="animate-fade-in">
        <ItemCard
          name={product.title}
          detail={detail}
          src={product.image_url}
          bcStamp={product.source === "birdie_and_claire"}
          size="sm"
          selection={{
            selected: product.id === currentProductId,
            onSelectedChange: (selected) => onPickedChange(product, selected),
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
      {onLoadMore && <LoadMoreSentinel as="li" onVisible={onLoadMore} loading={loadingMore} />}
    </ul>
  );
}

// The search service sleeps when idle, so the first search after a while can take many seconds.
const SLOW_SEARCH_MS = 1500;

function SlowSearchNote() {
  return (
    <Text variant="caption" role="status" className="mb-sm block animate-fade-in text-secondary">
      Still searching. The first search can take a few seconds.
    </Text>
  );
}

function ItemsLoading({ label }: { label: string }) {
  return (
    // As many as fill the panel's first rows, each with the name and detail lines a card has.
    <Box role="status" aria-label={label} className="flex flex-wrap gap-md p-card-hover">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
        <Box key={item} className="flex w-item-sm flex-col gap-xs">
          <Skeleton className="h-item-sm w-full" />
          <Skeleton className="h-sm w-3/4" />
          <Skeleton className="h-sm w-1/2" />
        </Box>
      ))}
    </Box>
  );
}
