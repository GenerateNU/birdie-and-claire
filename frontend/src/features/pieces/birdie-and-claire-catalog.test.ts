import { expect, test } from "bun:test";

import { ProductCategory } from "@/api/generated/types.gen";
import { catalogTabs } from "@/features/pieces/birdie-and-claire-catalog";

// My Pieces' filter lists catalogTabs, so a category the API adds would otherwise never be offered.
test("there is one tab for each product category", () => {
  expect(catalogTabs.map((tab) => tab.value).toSorted()).toEqual(
    Object.values(ProductCategory).toSorted(),
  );
});
