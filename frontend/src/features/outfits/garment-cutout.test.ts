import { describe, expect, test } from "bun:test";

import { cutOutPixels } from "@/features/outfits/garment-cutout";

const SIDE = 10;

const GARMENT_START = 3;

const GARMENT_END = 7;

type Rgba = [number, number, number, number];

const WHITE: Rgba = [255, 255, 255, 255];

const NAVY: Rgba = [20, 30, 80, 255];

const LIGHT_GRAY: Rgba = [246, 246, 246, 255];

const TRANSPARENT: Rgba = [0, 0, 0, 0];

const SHADOW: Rgba = [200, 200, 200, 255];

/** A square photo with a square garment in the middle. bun test has no ImageData, so this builds one. */
function photo(background: Rgba, garment: Rgba): ImageData {
  const data = new Uint8ClampedArray(SIDE * SIDE * 4);

  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const inGarment =
        x >= GARMENT_START && x < GARMENT_END && y >= GARMENT_START && y < GARMENT_END;

      data.set(inGarment ? garment : background, (y * SIDE + x) * 4);
    }
  }

  return { data, width: SIDE, height: SIDE, colorSpace: "srgb" };
}

function alphaAt({ data }: ImageData, x: number, y: number): number {
  return data[(y * SIDE + x) * 4 + 3];
}

function paintRow({ data }: ImageData, color: Rgba, y: number, fromX: number, toX: number) {
  for (let x = fromX; x < toX; x++) {
    data.set(color, (y * SIDE + x) * 4);
  }
}

const GARMENT_BOX = {
  left: GARMENT_START / SIDE,
  top: GARMENT_START / SIDE,
  right: GARMENT_END / SIDE,
  bottom: GARMENT_END / SIDE,
  topEdgeWidth: (GARMENT_END - GARMENT_START) / SIDE,
};

describe("cutting a garment out of its photo", () => {
  test("keeps a white garment in a photo that is cut out already", () => {
    const pixels = photo(TRANSPARENT, WHITE);

    expect(cutOutPixels(pixels)).toEqual(GARMENT_BOX);
    expect(alphaAt(pixels, GARMENT_START, GARMENT_START)).toBe(255);
    expect(alphaAt(pixels, GARMENT_END - 1, GARMENT_END - 1)).toBe(255);
  });

  test("clears the white background of an opaque photo", () => {
    const pixels = photo(WHITE, NAVY);

    expect(cutOutPixels(pixels)).toEqual(GARMENT_BOX);
    expect(alphaAt(pixels, 0, 0)).toBe(0);
    expect(alphaAt(pixels, GARMENT_START - 1, GARMENT_START)).toBe(0);
    expect(alphaAt(pixels, GARMENT_START, GARMENT_START)).toBe(255);
  });

  test("keeps a white garment on a light gray backdrop and clears the backdrop", () => {
    const pixels = photo(LIGHT_GRAY, WHITE);

    expect(cutOutPixels(pixels)).toEqual(GARMENT_BOX);
    expect(alphaAt(pixels, 0, 0)).toBe(0);
    expect(alphaAt(pixels, GARMENT_START, GARMENT_START)).toBe(255);
    expect(alphaAt(pixels, GARMENT_END - 1, GARMENT_END - 1)).toBe(255);
  });

  test("clears the backdrop when the top-left corner is in shadow", () => {
    const pixels = photo(LIGHT_GRAY, WHITE);

    pixels.data.set(SHADOW, 0);
    pixels.data.set(SHADOW, 4);
    pixels.data.set(SHADOW, SIDE * 4);

    expect(cutOutPixels(pixels)).toEqual(GARMENT_BOX);
    expect(alphaAt(pixels, SIDE - 1, SIDE - 1)).toBe(0);
    expect(alphaAt(pixels, GARMENT_START, GARMENT_START)).toBe(255);
  });

  test("measures a flared garment's top edge apart from its widest point", () => {
    const shorts = photo(TRANSPARENT, TRANSPARENT);

    paintRow(shorts, NAVY, 2, 3, 7);

    for (let y = 3; y < 8; y++) {
      paintRow(shorts, NAVY, y, 1, 9);
    }

    expect(cutOutPixels(shorts)).toMatchObject({ left: 0.1, right: 0.9, topEdgeWidth: 0.4 });
  });
});
