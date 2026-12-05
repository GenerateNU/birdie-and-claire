import { describe, expect, test } from "bun:test";

import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { seedProductSchema, toSeedProduct } from "@/features/outfits/seed-product";

const storeProduct: BirdieAndClaireProductResponse = {
  created_at: "2026-11-20T15:04:05Z",
  handle: "elise-sweater",
  id: "6f1c2d4e-1111-4a2b-9c3d-000000000001",
  image_url: "https://cdn.example.com/elise.png",
  owned: false,
  product_type: "Sweater",
  secondary_type: "sweater",
  shopify_id: 101,
  slot: "top",
  source: "birdie_and_claire",
  tags: ["knit"],
  title: "Elise Sweater",
  updated_at: "2026-11-21T15:04:05Z",
};

describe("toSeedProduct", () => {
  test("keeps only the fields the editor reads", () => {
    expect(toSeedProduct(storeProduct)).toEqual({
      id: storeProduct.id,
      title: "Elise Sweater",
      handle: "elise-sweater",
      slot: "top",
      source: "birdie_and_claire",
      image_url: "https://cdn.example.com/elise.png",
      secondary_type: "sweater",
    });
  });
});

describe("seedProductSchema", () => {
  test("accepts a seed made from a store product", () => {
    const seed = toSeedProduct(storeProduct);

    expect(seedProductSchema.parse(seed)).toEqual(seed);
  });

  test("accepts null photo, handle, and type", () => {
    const seed = {
      ...toSeedProduct(storeProduct),
      image_url: null,
      handle: null,
      secondary_type: null,
    };

    expect(seedProductSchema.parse(seed)).toEqual(seed);
  });

  test("treats missing or hand-edited state as no seed", () => {
    const seed = toSeedProduct(storeProduct);

    const invalid = [
      undefined,
      null,
      "elise-sweater",
      {},
      { ...seed, slot: "hat" },
      { ...seed, id: 42 },
      { ...seed, source: "elsewhere" },
      { title: seed.title },
    ];

    for (const value of invalid) {
      expect(seedProductSchema.safeParse(value).success).toBe(false);
    }
  });
});
