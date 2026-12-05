import { describe, expect, test } from "bun:test";

import type { ProductResponse } from "@/api/generated/types.gen";
import { matchesSearch, similarProductsHeading } from "@/features/pieces/product-search";

function product(fields: Partial<ProductResponse>): ProductResponse {
  return {
    id: "product",
    shopify_id: 1,
    handle: "product",
    title: "",
    product_type: null,
    slot: "top",
    source: "birdie_and_claire",
    tags: [],
    secondary_type: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    image_url: null,
    ...fields,
  };
}

describe("matchesSearch", () => {
  const redSweater = product({
    title: "Nora Red Mock-Neck Pullover",
    product_type: "Sweaters",
    tags: ["Knitwear"],
  });

  test("matches the start of a word, ignoring case", () => {
    expect(matchesSearch(redSweater, "RED")).toBe(true);
    expect(matchesSearch(redSweater, "sweater")).toBe(true);
    expect(matchesSearch(product({ title: "Tailored Shirt" }), "red")).toBe(false);
  });

  test("needs every word, in any field", () => {
    expect(matchesSearch(redSweater, "red sweaters knitwear")).toBe(true);
    expect(matchesSearch(redSweater, "red cardigan")).toBe(false);
  });

  test("splits on hyphens and underscores", () => {
    expect(matchesSearch(redSweater, "neck")).toBe(true);
    expect(matchesSearch(product({ secondary_type: "slip_dress" }), "slip_dress")).toBe(true);
  });
});

describe("similarProductsHeading", () => {
  test("says nothing matched when the similar products are the whole page", () => {
    expect(similarProductsHeading("tops", "heels", false)).toBe(
      "No exact matches for “heels”, so here are similar tops",
    );
  });

  test("is a plain label after exact matches", () => {
    expect(similarProductsHeading("tops", "heels", true)).toBe("Similar tops");
  });
});
