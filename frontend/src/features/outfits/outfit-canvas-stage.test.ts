import { describe, expect, test } from "bun:test";

import type { GarmentBox } from "@/features/outfits/garment-cutout";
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

const SHORTS: Product = {
  ...DRESS,
  id: "shorts",
  title: "Black Shorts",
  slot: "bottom",
  handle: "shorts",
  image_url: "https://example.com/shorts.png",
};

const [{ spot }] = placeOnCanvas([DRESS]);

const [{ spot: bottomSpot }] = placeOnCanvas([SHORTS]);

const FILLED_PHOTO: GarmentBox = { left: 0, top: 0, right: 1, bottom: 1, topEdgeWidth: 1 };

/** A garment filling a photo of the given height over width. */
function drawn(photoAspect: number | null): DrawnGarment {
  return {
    product: DRESS,
    spot,
    garment: FILLED_PHOTO,
    photoAspect,
    src: "",
    uncut: photoAspect === null,
  };
}

function drawnBottom(garment: GarmentBox, photoAspect: number): DrawnGarment {
  return { product: SHORTS, spot: bottomSpot, garment, photoAspect, src: "", uncut: false };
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

describe("placing a bottom", () => {
  // Shorts whose legs flare to twice the waistband's width.
  const shorts: GarmentBox = { left: 0, top: 0, right: 1, bottom: 0.5, topEdgeWidth: 0.5 };

  test("draws the waistband at the spot's width, however far the legs flare", () => {
    const placement = garmentPlacement(drawnBottom(shorts, 1));

    expect(canvasWidth(placement) * shorts.topEdgeWidth).toBeCloseTo(bottomSpot.garmentWidth);
  });

  test("keeps a bottom at its photo's proportions", () => {
    expect(garmentPlacement(drawnBottom(shorts, 1)).height).toBeUndefined();
  });

  test("narrows a full-length bottom so it stops at the spot's height", () => {
    const width = canvasWidth(garmentPlacement(drawnBottom(FILLED_PHOTO, 4)));

    expect(width * 4).toBeCloseTo(bottomSpot.maxGarmentHeight ?? Number.NaN);
  });
});
