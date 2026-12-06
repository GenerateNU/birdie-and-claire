import { describe, expect, test } from "bun:test";

import { defaultOutfitName } from "@/features/outfits/default-outfit-name";

describe("defaultOutfitName", () => {
  test("capitalizes every word of a preset occasion", () => {
    expect(defaultOutfitName("Casual Outing", 1)).toBe("Casual Outing Outfit 1");
  });

  test("capitalizes a typed occasion", () => {
    expect(defaultOutfitName("baby shower", 1)).toBe("Baby Shower Outfit 1");
  });

  test("leaves capitals after the first letter alone", () => {
    expect(defaultOutfitName("NYC trip", 2)).toBe("NYC Trip Outfit 2");
    expect(defaultOutfitName("mcDonald's party", 3)).toBe("McDonald's Party Outfit 3");
  });

  test("cuts the whole name to 100 characters after capitalizing", () => {
    const name = defaultOutfitName("a".repeat(250), 1);

    expect(name).toHaveLength(100);
    expect(name).toBe(`A${"a".repeat(99)}`);
  });
});
