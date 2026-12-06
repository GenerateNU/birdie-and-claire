import { describe, expect, test } from "bun:test";

import { RecommendationSetting } from "@/api/generated/types.gen";
import {
  weatherTiles,
  weatherTilesForSetting,
} from "@/features/outfits/create-outfit/create-outfit-options";

describe("weatherTilesForSetting", () => {
  test("offers every tile outdoors", () => {
    expect(weatherTilesForSetting(RecommendationSetting.OUTDOORS)).toEqual(weatherTiles);
  });

  test("leaves out Freezing indoors and keeps the rest in order", () => {
    expect(weatherTilesForSetting(RecommendationSetting.INDOORS).map((tile) => tile.value)).toEqual(
      ["hot", "warm", "cool", "cold"],
    );
  });
});
