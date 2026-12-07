import { describe, expect, test } from "bun:test";

import { OutfitCardSize } from "@/design-system/tokens/layout";
import { cardCropRange } from "@/features/outfits/outfit-canvas-stage";
import { placeOnCanvas, type Product } from "@/features/outfits/outfit-items";

// One product for every spot a garment can take: a top at each depth and one beside the body, a
// bottom, a regular and an overlay one-piece, a pair of shoes, each accessory with its own spot,
// and three in the column.
const PIECES: Pick<Product, "slot" | "secondary_type">[] = [
  { slot: "top", secondary_type: null },
  { slot: "top", secondary_type: "cardigan" },
  { slot: "top", secondary_type: "jacket" },
  { slot: "top", secondary_type: "coat" },
  { slot: "top", secondary_type: null },
  { slot: "bottom", secondary_type: null },
  { slot: "one_piece", secondary_type: null },
  { slot: "one_piece", secondary_type: "pinafore" },
  { slot: "shoe", secondary_type: null },
  { slot: "accessory", secondary_type: "hat" },
  { slot: "accessory", secondary_type: "scarf" },
  { slot: "accessory", secondary_type: "necklace" },
  { slot: "accessory", secondary_type: "belt" },
  { slot: "accessory", secondary_type: "bag" },
  { slot: "accessory", secondary_type: null },
  { slot: "accessory", secondary_type: null },
  { slot: "accessory", secondary_type: null },
];

describe("the outfit card's crop of the canvas", () => {
  test("shows every spot a garment can take", () => {
    const placements = placeOnCanvas(
      PIECES.map((piece, index) => ({
        ...piece,
        id: `${piece.secondary_type ?? piece.slot}-${index}`,
        title: piece.slot,
        handle: `${piece.slot}-${index}`,
        source: "birdie_and_claire",
        image_url: `https://example.com/${index}.png`,
      })),
    );

    // A product left without a spot would leave that spot out of the check below.
    expect(placements).toHaveLength(PIECES.length);

    // The tokens are strings like "15rem", and parseFloat drops the unit. Only their ratio matters.
    const crop = cardCropRange({
      width: parseFloat(OutfitCardSize.width),
      height: parseFloat(OutfitCardSize.imageHeight),
    });

    const cropped = placements
      .map(({ product, spot }) => ({
        product: product.id,
        left: spot.centerX - spot.garmentWidth / 2,
        right: spot.centerX + spot.garmentWidth / 2,
      }))
      .filter(({ left, right }) => left < crop.left || right > crop.right)
      .map(
        ({ product, left, right }) =>
          `${product} spans x ${left} to ${right}, but the card shows ${crop.left} to ${crop.right} (canvas px)`,
      );

    // This pins the numbers. No layout runs under bun test, so it can't see the stage's CSS.
    expect(cropped).toEqual([]);
  });
});
