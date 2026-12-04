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

/** The q to send for what the user has typed: undefined until they pause on SEARCH_MIN_LENGTH
 * characters that hold a word. */
export function useProductSearch(typed: string): string | undefined {
  const search = useDebouncedValue(typed.trim(), SEARCH_DEBOUNCE_MS);

  return search.length >= SEARCH_MIN_LENGTH && words(search).length > 0 ? search : undefined;
}

/** Whether every word of search starts a word in the product's title, types or tags, as the API's
 * q matches. For a list the client already holds, such as suggestions. */
export function matchesSearch(product: ProductResponse, search: string): boolean {
  // join writes a missing field as an empty string.
  const productWords = words(
    [product.title, product.product_type, product.secondary_type, ...product.tags].join(" "),
  );

  return words(search).every((word) =>
    productWords.some((productWord) => productWord.startsWith(word)),
  );
}

/** Pages a Birdie & Claire product list, searched by query.q. While a new search loads, the last
 * results stay on screen and isPlaceholderData is set. */
export function useSearchedProductPages(query: ListBirdieAndClaireProductsData["query"]) {
  const pages = usePagination({
    ...listBirdieAndClaireProductsInfiniteOptions({ query }),
    placeholderData: keepPreviousData,
    // A search sent while the embedder was cold comes back with no similar products, so a search is
    // asked again rather than served from the cache.
    staleTime: query.q === undefined ? undefined : 0,
  });

  return {
    ...pages,
    /** The items are the products most similar to the search, because none matched its words. */
    similar: !pages.isPlaceholderData && pages.data?.pages[0]?.similar === true,
  };
}
