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

import {
  listBirdieAndClaireProductsInfiniteOptions,
  suggestOutfitItemsOptions,
} from "@/api/generated/@tanstack/react-query.gen";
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
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";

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
  /** Removes the spot, when the user unpicks its current product. */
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

function ignoreSearch() {}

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
          Click an item to {spot === null ? "add" : "swap"}
        </Text>
      </header>
      <SearchField
        label={`Search ${plural}`}
        placeholder={`Search ${plural}`}
        value=""
        onValueChange={ignoreSearch}
        onSubmit={ignoreSearch}
        inactive
        leadingIcon={MagnifyingGlassIcon}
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
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPickedChange={changePicked}
          />
        )}
        {tab === "owned" && (
          <SlotProducts
            card={card}
            list="owned"
            currentProductId={currentProductId}
            takenProductIds={takenProductIds}
            onPickedChange={changePicked}
          />
        )}
        {tab === "catalog" && (
          <SlotProducts
            card={card}
            list="catalog"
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
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPickedChange: (product: Product, picked: boolean) => void;
};

function SuggestedItems({
  outfitId,
  suggestionsFor,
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

  const products =
    "card" in suggestionsFor
      ? suggestionsQuery.data.slot_suggestions
      : // The original leads, so the user can swap back to it.
        [
          suggestionsFor.original,
          ...(suggestionsQuery.data.suggestions[suggestionsFor.original.id] ?? []),
        ];

  return (
    <ItemGrid
      products={products.filter((product) => !takenProductIds.has(product.id))}
      currentProductId={currentProductId}
      emptyTitle="No suggestions yet"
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
    allTaken: (plural) => `All your ${plural} are already in this outfit`,
  },
  catalog: {
    loading: "Loading the catalog",
    loadError: "Couldn't load the catalog.",
    loadMoreError: "Couldn't load more of the catalog.",
    detail: "Birdie & Claire",
    empty: () => "Nothing in the catalog for this slot yet",
    allTaken: (plural) => `All the catalog's ${plural} are already in this outfit`,
  },
};

type SlotProductsProps = {
  card: OutfitCard;
  list: ProductList;
  currentProductId: string | null;
  takenProductIds: Set<string>;
  onPickedChange: (product: Product, picked: boolean) => void;
};

/** A card's Birdie & Claire products, a page at a time: the whole catalog, or only the shopper's own. */
function SlotProducts({
  card,
  list,
  currentProductId,
  takenProductIds,
  onPickedChange,
}: SlotProductsProps) {
  const copy = PRODUCT_LIST_COPY[list];
  const filter = cardFilter(card);

  const { data, isPending, fetchNextPage, hasNextPage, isFetching, isFetchNextPageError, refetch } =
    usePagination(
      listBirdieAndClaireProductsInfiniteOptions({
        query: { ...filter, slot: [filter.slot], owned_only: list === "owned", limit: PAGE_SIZE },
      }),
    );

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  if (isPending) {
    return <ItemsLoading label={copy.loading} />;
  }

  if (data === undefined) {
    return <ErrorState message={copy.loadError} onRetry={() => void refetch()} />;
  }

  const loaded = data.pages.flatMap((page) => page.items);
  const products = loaded.filter((product) => !takenProductIds.has(product.id));
  const { plural } = outfitCard(card);

  return (
    <>
      <ItemGrid
        products={products}
        detail={copy.detail}
        currentProductId={currentProductId}
        emptyTitle={loaded.length === 0 ? copy.empty(plural) : copy.allTaken(plural)}
        onLoadMore={hasNextPage ? loadMore : undefined}
        onPickedChange={onPickedChange}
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
  detail?: string;
  currentProductId: string | null;
  emptyTitle: string;
  /** Set while more pages remain; called when the end of the grid scrolls into view. */
  onLoadMore?: () => void;
  onPickedChange: (product: Product, picked: boolean) => void;
};

function ItemGrid({
  products,
  detail,
  currentProductId,
  emptyTitle,
  onLoadMore,
  onPickedChange,
}: ItemGridProps) {
  // A page whose products were all taken can be empty while later pages still have some.
  if (products.length === 0 && onLoadMore === undefined) {
    return <EmptyState title={emptyTitle} />;
  }

  return (
    <ul className="flex flex-wrap gap-md p-card-hover">
      {products.map((product) => (
        <li key={product.id}>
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
      ))}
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
