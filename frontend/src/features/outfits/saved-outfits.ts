import type { InfiniteData, Query } from "@tanstack/react-query";

import {
  listCollectionOutfitsInfiniteQueryKey,
  listOutfitsInfiniteQueryKey,
} from "@/api/generated/@tanstack/react-query.gen";
import type { ErrorModel, ProductResponse } from "@/api/generated/types.gen";

// 12 fills whole rows at 2, 3, 4 and 6 columns. Each outfit costs one garment cut-out per product,
// so pages stay small. The saved outfits and each collection's outfits render the same cards.
export const OUTFIT_LIST_PAGE_SIZE = 12;

// The saved outfits and each collection's outfits are separate lists of the same cards, so a change
// to an outfit has to reach all of them. Each list's query key carries its operation id, which is what
// these ids are. The collection's own id is not needed to read it, so the path id is left empty.
const outfitListIds = new Set([
  listOutfitsInfiniteQueryKey()[0]._id,
  listCollectionOutfitsInfiniteQueryKey({ path: { id: "" } })[0]._id,
]);

/** Whether a query is one of the outfit lists: the saved outfits or a collection's outfits. */
export function isOutfitList(query: Query): boolean {
  // SAFETY: every query key in the app is a one-item array of the generated client's params, which
  // carry the operation id. Keys of other queries have no `_infinite` and so never match.
  const [params] = query.queryKey as ReturnType<typeof listOutfitsInfiniteQueryKey>;

  return params._infinite === true && outfitListIds.has(params._id);
}

/** An outfit's product titles for its card's subtitle, in the order the API lists them. */
export function piecesLine(products: Pick<ProductResponse, "title">[]): string {
  return products.map((product) => product.title).join(", ");
}

/**
 * Whether to show the empty state: nothing has loaded and no page is left to load. A first page
 * can come back empty while more follow, and that is still loading, not empty.
 */
export function isEmptyList(loadedCount: number, hasMore: boolean): boolean {
  return loadedCount === 0 && !hasMore;
}

/**
 * Whether a failed delete means the outfit is already gone: the API answers 404 for an outfit that
 * is missing or isn't the user's. The user asked for it to be gone, so that counts as success.
 */
export function isAlreadyDeleted(error: ErrorModel | null | undefined): boolean {
  return error?.status === 404;
}

/**
 * The outfit whose card takes focus once `deletedId` leaves the list: the next one, or null when
 * it was the last, which sends focus to the list itself.
 */
export function nextFocusAfterDelete(outfitIds: string[], deletedId: string): string | null {
  const index = outfitIds.indexOf(deletedId);

  if (index === -1) {
    return null;
  }

  return outfitIds[index + 1] ?? null;
}

/**
 * The loaded pages without `outfitId`, so a list can drop a deleted outfit before its refreshed pages
 * arrive. It takes the saved outfits' pages and a collection's alike. Pages that never had it come
 * back unchanged, and everything else on a page, such as its cursor, is left alone.
 */
export function withoutOutfit<TPage extends { items: { id: string }[] }>(
  data: InfiniteData<TPage> | undefined,
  outfitId: string,
): InfiniteData<TPage> | undefined {
  if (!data?.pages.some((page) => page.items.some((outfit) => outfit.id === outfitId))) {
    return data;
  }

  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.filter((outfit) => outfit.id !== outfitId),
    })),
  };
}
