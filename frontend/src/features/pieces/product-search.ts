import { keepPreviousData } from "@tanstack/react-query";

import { listBirdieAndClaireProductsInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { ListBirdieAndClaireProductsData, ProductResponse } from "@/api/generated/types.gen";
import { zListBirdieAndClaireProductsQuery } from "@/api/generated/zod.gen";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { usePagination } from "@/lib/use-pagination";

export const SEARCH_MAX_LENGTH =
  zListBirdieAndClaireProductsQuery.shape.q.unwrap().maxLength ?? undefined;

const SEARCH_DEBOUNCE_MS = 300;

const SEARCH_MIN_LENGTH = 2;

// The same breaks the API's text match splits words on.
const WORD_BREAKS = /[\s_-]+/;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(WORD_BREAKS)
    .filter((word) => word !== "");
}

function searchFor(text: string): string | undefined {
  return text.length >= SEARCH_MIN_LENGTH && words(text).length > 0 ? text : undefined;
}

/** The q to send, or undefined until the user pauses on something worth searching. */
export function useProductSearch(typed: string): string | undefined {
  return searchFor(useDebouncedValue(typed.trim(), SEARCH_DEBOUNCE_MS));
}

/** Whether the typed text will change the search once typing pauses. */
export function isSearchPending(typed: string, search: string | undefined): boolean {
  return searchFor(typed.trim()) !== search;
}

/** Matches the way the API's q does, for a list the client already holds. */
export function matchesSearch(product: ProductResponse, search: string): boolean {
  // join writes a missing field as an empty string.
  const productWords = words(
    [product.title, product.product_type, product.secondary_type, ...product.tags].join(" "),
  );

  return words(search).every((word) =>
    productWords.some((productWord) => productWord.startsWith(word)),
  );
}

/** Pages a Birdie & Claire product list, keeping the last results up while a new search loads. */
export function useSearchedProductPages(query: ListBirdieAndClaireProductsData["query"]) {
  return usePagination({
    ...listBirdieAndClaireProductsInfiniteOptions({ query }),
    placeholderData: keepPreviousData,
    // A search answered while the embedder was cold has no similar products, so don't cache it.
    staleTime: query.q === undefined ? undefined : 0,
  });
}

/** The heading between a search's exact matches and the similar products the API adds after them. */
export function similarProductsHeading(
  plural: string,
  search: string | undefined,
  hasExactMatches: boolean,
): string {
  return hasExactMatches || search === undefined
    ? `Similar ${plural}`
    : `No exact matches for “${search}”, so here are similar ${plural}`;
}
