import {
  CARDS_TAKING_SEVERAL,
  cardFor,
  clashes,
  type Product,
} from "@/features/outfits/outfit-items";

// The recommend endpoint rejects a third included accessory; maxIncludedAccessories in the
// backend's services/included_products.go is the same cap.
const maxIncludedAccessories = 2;

/** Returns the included products with product added last. Every outfit wears all of them, so it
 * drops each earlier product the new one can't share an outfit with: one on the same outfit card,
 * one that clashes, and the oldest accessory once the cap is reached. */
export function withIncludedProduct<T extends Product>(products: T[], product: T): T[] {
  const card = cardFor(product);
  const takesSeveral = CARDS_TAKING_SEVERAL.includes(card);

  const kept = products.filter(
    (included) => !clashes(product, included) && (takesSeveral || cardFor(included) !== card),
  );

  const accessories = kept.filter((included) => included.slot === "accessory");

  const oldestOverCap =
    product.slot === "accessory" && accessories.length >= maxIncludedAccessories
      ? accessories[0]
      : undefined;

  return [...kept.filter((included) => included !== oldestOverCap), product];
}

/** How the Review and Occasion Details rows show the included products, as in Figma:
 * "2 (Mora mock neck, Linen blazer)". */
export function includedProductsSummary(products: Pick<Product, "title">[]) {
  if (products.length === 0) {
    return "None";
  }

  return `${products.length} (${products.map((product) => product.title).join(", ")})`;
}
