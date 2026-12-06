import { describe, expect, test } from "bun:test";

import type { StylePreferences } from "@/api/generated/types.gen";
import { samePreferences } from "@/features/style-preferences/style-preferences";

const saved: StylePreferences = {
  style: ["chic_avant_garde"],
  neckline: ["high", "low"],
  bottoms: ["pants"],
  shoes: [],
  include_one_pieces: true,
};

describe("samePreferences", () => {
  test("ignores the order options were picked in", () => {
    expect(samePreferences(saved, { ...saved, neckline: ["low", "high"] })).toBe(true);
  });

  test("notices a pick added or removed", () => {
    expect(samePreferences(saved, { ...saved, shoes: ["boots"] })).toBe(false);
    expect(samePreferences(saved, { ...saved, neckline: ["high"] })).toBe(false);
  });

  test("notices a swapped pick of the same count", () => {
    expect(samePreferences(saved, { ...saved, bottoms: ["skirt"] })).toBe(false);
  });

  test("notices the one-pieces checkbox", () => {
    expect(samePreferences(saved, { ...saved, include_one_pieces: false })).toBe(false);
  });
});
