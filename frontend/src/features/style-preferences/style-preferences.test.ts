import { describe, expect, test } from "bun:test";

import type { StylePreferences } from "@/api/generated/types.gen";
import {
  draftFromPreferences,
  noPreferences,
  preferencesFromDraft,
  samePreferences,
} from "@/features/style-preferences/style-preferences";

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

  test("notices include_one_pieces", () => {
    expect(samePreferences(saved, { ...saved, include_one_pieces: false })).toBe(false);
  });
});

describe("preferencesFromDraft", () => {
  test("turns Dress or Jumpsuit into include_one_pieces", () => {
    const onlyDress = preferencesFromDraft({ ...noPreferences, bottoms: ["skirt", "dress"] });

    expect(onlyDress.bottoms).toEqual(["skirt"]);
    expect(onlyDress.include_one_pieces).toBe(true);
    expect(preferencesFromDraft({ ...noPreferences, bottoms: ["jumpsuit"] })).toEqual({
      ...noPreferences,
      include_one_pieces: true,
    });
  });

  test("leaves one-pieces out when only other bottoms are picked", () => {
    expect(preferencesFromDraft({ ...noPreferences, bottoms: ["pants"] }).include_one_pieces).toBe(
      false,
    );
  });

  test("keeps one-pieces in when no bottoms are picked", () => {
    expect(preferencesFromDraft(noPreferences).include_one_pieces).toBe(true);
    expect(preferencesFromDraft(noPreferences, false).include_one_pieces).toBe(false);
  });
});

describe("draftFromPreferences", () => {
  test("picks Dress and Jumpsuit when include_one_pieces is on", () => {
    expect(draftFromPreferences(saved).bottoms).toEqual(["pants", "dress", "jumpsuit"]);
  });

  test("picks neither when include_one_pieces is off", () => {
    expect(draftFromPreferences({ ...saved, include_one_pieces: false }).bottoms).toEqual([
      "pants",
    ]);
  });

  test("round-trips through preferencesFromDraft", () => {
    expect(preferencesFromDraft(draftFromPreferences(saved))).toEqual(saved);
  });
});
