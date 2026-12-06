import { describe, expect, test } from "bun:test";

import {
  includedProductsSummary,
  withIncludedProduct,
} from "@/features/outfits/create-outfit/included-products";
import type { Product } from "@/features/outfits/outfit-items";

function product(
  id: string,
  slot: Product["slot"],
  secondaryType: Product["secondary_type"] = null,
): Product {
  return {
    id,
    title: id,
    slot,
    secondary_type: secondaryType,
    handle: id,
    source: "birdie_and_claire",
    image_url: null,
  };
}

const tee = product("tee", "top");

const sweater = product("sweater", "top", "sweater");

const blazer = product("blazer", "top", "blazer");

const coat = product("coat", "top", "coat");

const skirt = product("skirt", "bottom");

const dress = product("dress", "one_piece");

const pinafore = product("pinafore", "one_piece", "pinafore");

const loafers = product("loafers", "shoe");

const sneakers = product("sneakers", "shoe");

const bag = product("bag", "accessory", "bag");

const belt = product("belt", "accessory", "belt");

const hat = product("hat", "accessory", "hat");

function includeAll(products: Product[]) {
  return products.reduce<Product[]>(
    (included, product) => withIncludedProduct(included, product),
    [],
  );
}

describe("withIncludedProduct", () => {
  test("keeps products on different cards", () => {
    expect(includeAll([blazer, tee, skirt, loafers, bag])).toEqual([
      blazer,
      tee,
      skirt,
      loafers,
      bag,
    ]);
  });

  test("replaces the earlier product on the same card", () => {
    expect(includeAll([tee, sweater])).toEqual([sweater]);
    expect(includeAll([blazer, coat])).toEqual([coat]);
    expect(includeAll([loafers, sneakers])).toEqual([sneakers]);
  });

  test("clears what clashes with a regular dress", () => {
    expect(includeAll([tee, skirt, sweater, blazer, dress])).toEqual([sweater, blazer, dress]);
  });

  test("keeps a plain top under a pinafore", () => {
    expect(includeAll([tee, skirt, pinafore])).toEqual([tee, pinafore]);
  });

  test("clears a dress when a bottom is added", () => {
    expect(includeAll([dress, skirt])).toEqual([skirt]);
  });

  test("keeps two accessories and drops the oldest for a third", () => {
    expect(includeAll([bag, belt])).toEqual([bag, belt]);
    expect(includeAll([bag, tee, belt, hat])).toEqual([tee, belt, hat]);
  });
});

describe("includedProductsSummary", () => {
  test("counts and names the products", () => {
    expect(includedProductsSummary([tee, blazer])).toBe("2 (tee, blazer)");
  });

  test("says None for no products", () => {
    expect(includedProductsSummary([])).toBe("None");
  });
});
