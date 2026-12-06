import { describe, expect, test } from "bun:test";

import { garmentPlacement, type DrawnGarment } from "@/features/outfits/outfit-canvas-stage";
import { CANVAS_SIZE, placeOnCanvas, type Product } from "@/features/outfits/outfit-items";

const DRESS: Product = {
  id: "dress",
  title: "Lilly Jumpsuit",
  slot: "one_piece",
  secondary_type: null,
  handle: "dress",
  source: "birdie_and_claire",
  image_url: "https://example.com/dress.png",
};

const [{ spot }] = placeOnCanvas([DRESS]);

/** A garment filling a photo of the given height over width. */
function drawn(photoAspect: number | null): DrawnGarment {
  return {
    product: DRESS,
    spot,
    garment: { left: 0, top: 0, right: 1, bottom: 1 },
    photoAspect,
    src: "",
    uncut: photoAspect === null,
  };
}

function canvasWidth(placement: ReturnType<typeof garmentPlacement>): number {
  return (parseFloat(String(placement.width)) / 100) * CANVAS_SIZE.width;
}

describe("placing a one-piece", () => {
  test("draws a short dress at the spot's width", () => {
    expect(canvasWidth(garmentPlacement(drawn(1.5)))).toBeCloseTo(spot.garmentWidth);
  });

  test("narrows a long, narrow one-piece so it stops at the spot's height", () => {
    const width = canvasWidth(garmentPlacement(drawn(4)));

    expect(width * 4).toBeCloseTo(spot.maxGarmentHeight ?? Number.NaN);
  });

  test("keeps an uncut photo at the spot's width, since its height isn't known", () => {
    expect(canvasWidth(garmentPlacement(drawn(null)))).toBeCloseTo(spot.garmentWidth);
  });
});
