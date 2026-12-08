import { useQuery, type Query, type QueryClient } from "@tanstack/react-query";

import {
  listBirdieAndClaireProductsInfiniteQueryKey,
  listBirdieAndClaireProductsOptions,
} from "@/api/generated/@tanstack/react-query.gen";
import type { ListBirdieAndClaireProductsData, ProductCategory } from "@/api/generated/types.gen";

export type CatalogFilter = Omit<
  ListBirdieAndClaireProductsData["query"],
  "limit" | "cursor" | "q"
>;

type CatalogTab = {
  label: string;
  /** My Pieces filters by the API's category of the same name. The backend's owned products
   * repository spells out the same rule as filter in ListOwnedProducts, and has to change with it. */
  value: ProductCategory;
  filter: Pick<CatalogFilter, "slot" | "product_type" | "exclude_product_type">;
};

// Shopify's product type for sweaters, which sit in the top slot with every other top.
const sweaterProductType = "Sweaters";

/** The Add Items tabs from Figma, plus Shoes, which Figma leaves out. My Pieces' filter lists the same
 * labels, in this order. Show them through useCatalogTabs, which hides Shoes while the catalog has none. */
export const catalogTabs: CatalogTab[] = [
  {
    label: "Tops",
    value: "tops",
    filter: { slot: ["top"], exclude_product_type: sweaterProductType },
  },
  {
    label: "Sweaters",
    value: "sweaters",
    filter: { slot: ["top"], product_type: sweaterProductType },
  },
  { label: "Bottoms", value: "bottoms", filter: { slot: ["bottom"] } },
  { label: "Dresses & Jumpsuits", value: "jumpsuits", filter: { slot: ["one_piece"] } },
  { label: "Accessories", value: "accessories", filter: { slot: ["accessory"] } },
  { label: "Shoes", value: "shoes", filter: { slot: ["shoe"] } },
];

/** The catalog tabs to show. Birdie & Claire sells no shoes yet, so Shoes appears only once the
 * catalog has one. */
export function useCatalogTabs(): CatalogTab[] {
  const hasShoesQuery = useQuery({
    ...listBirdieAndClaireProductsOptions({ query: { slot: ["shoe"], limit: 1 } }),
    select: (page) => page.items.length > 0,
  });

  if (hasShoesQuery.data) {
    return catalogTabs;
  }

  return catalogTabs.filter((tab) => tab.value !== "shoes");
}

const catalogSlots = [...new Set(catalogTabs.flatMap((tab) => tab.filter.slot))];

/** Every product some tab shows. A search looks through all of them, not only the open tab's, so
 * a name finds its piece whichever tab is open. */
export const wholeCatalogFilter: CatalogFilter = { slot: catalogSlots };

/** The owned pieces some tab shows, for the Selected Items count and panel. */
export const ownedCatalogFilter: CatalogFilter = { slot: catalogSlots, owned_only: true };

/** Refetches every list of Birdie & Claire products, such as these tabs and the outfit editor's
 * picker. They mark or show owned pieces, so adding or removing one changes them. */
export function invalidateBirdieAndClaireCatalog(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ predicate: isBirdieAndClaireProductList });
}

const [{ _id: productListId }] = listBirdieAndClaireProductsInfiniteQueryKey({
  query: ownedCatalogFilter,
});

function isBirdieAndClaireProductList(query: Query): boolean {
  // SAFETY: a generated query key is a one-item array of the client's params, which carry the
  // operation id. A hand-written key starts with a string, which has no `_infinite`, so never matches.
  const [params] = query.queryKey as ReturnType<typeof listBirdieAndClaireProductsInfiniteQueryKey>;

  return params._infinite === true && params._id === productListId;
}
