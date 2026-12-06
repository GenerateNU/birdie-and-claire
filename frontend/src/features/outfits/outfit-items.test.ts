import { describe, expect, test } from "bun:test";

import { zListBirdieAndClaireProductsQuery, zProductResponse } from "@/api/generated/zod.gen";
import {
  cardFilter,
  cardFor,
  clashes,
  JACKET_TYPES,
  OUTFIT_CARDS,
  OVERLAY_DRESS_TYPES,
  placeOnCanvas,
  TOP_DEPTHS,
  type Product,
} from "@/features/outfits/outfit-items";

function product(
  id: string,
  slot: Product["slot"],
  secondaryType: Product["secondary_type"] = null,
): Product {
  return {
    id,
    title: id,
    slot,
    secondary_type: secondaryType,
    handle: id,
    source: "birdie_and_claire",
    image_url: `https://example.com/${id}.png`,
  };
}

const shirt = product("shirt", "top");

const tee = product("tee", "top");

const dress = product("dress", "one_piece");

const cardigan = product("cardigan", "top", "cardigan");

// The store doesn't sell an overlay one-piece yet.
const pinafore = product("pinafore", "one_piece", "pinafore");

// The store doesn't sell jackets, coats, or blazers yet.
const jacket = product("jacket", "top", "jacket");

const coat = product("coat", "top", "coat");

const blazer = product("blazer", "top", "blazer");

function spotOf(placements: ReturnType<typeof placeOnCanvas>, id: string) {
  const placement = placements.find((candidate) => candidate.product.id === id);

  if (placement === undefined) {
    throw new Error(`${id} was not placed`);
  }

  return placement.spot;
}

describe("placeOnCanvas", () => {
  test("draws a tank narrower than a tee, and the tee after it goes beside the body", () => {
    const tank = product("tank", "top", "tank");
    const teeAlone = spotOf(placeOnCanvas([tee]), "tee");
    const placements = placeOnCanvas([tank, tee]);
    const tankSpot = spotOf(placements, "tank");

    expect(tankSpot.garmentWidth).toBeLessThan(teeAlone.garmentWidth);
    expect(tankSpot.centerX).toBe(teeAlone.centerX);
    expect(spotOf(placements, "tee")).toBe(spotOf(placeOnCanvas([shirt, tee]), "tee"));
  });

  test("a regular dress clears a tank like a plain top, and a pinafore keeps it", () => {
    const tank = product("tank", "top", "tank");

    expect(clashes(dress, tank)).toBe(true);
    expect(clashes(pinafore, tank)).toBe(false);
  });

  test("gives spots in the order given, not by title", () => {
    const teeFirst = placeOnCanvas([tee, shirt]);
    const shirtFirst = placeOnCanvas([shirt, tee]);

    expect(teeFirst.map((placement) => placement.product.id)).toEqual(["tee", "shirt"]);
    expect(teeFirst[0].spot).toBe(shirtFirst[0].spot);
    expect(teeFirst[1].spot).toBe(shirtFirst[1].spot);
    expect(teeFirst[0].spot).not.toBe(teeFirst[1].spot);
  });

  test("layers an overlay one-piece over a plain top", () => {
    const placements = placeOnCanvas([shirt, pinafore]);

    expect(spotOf(placements, "pinafore").layer).toBeGreaterThan(spotOf(placements, "shirt").layer);
  });

  // A cardigan is the lowest depth a top with a type can have.
  test("layers a top with a type over an overlay one-piece", () => {
    const placements = placeOnCanvas([pinafore, cardigan]);

    expect(spotOf(placements, "cardigan").layer).toBeGreaterThan(
      spotOf(placements, "pinafore").layer,
    );
  });

  test("layers a jacket over a dress", () => {
    const placements = placeOnCanvas([jacket, dress]);

    expect(spotOf(placements, "jacket").layer).toBeGreaterThan(spotOf(placements, "dress").layer);
  });

  test("layers a coat over a cardigan over a plain top, whatever the order", () => {
    const placements = placeOnCanvas([coat, cardigan, shirt]);

    const shirtLayer = spotOf(placements, "shirt").layer;
    const cardiganLayer = spotOf(placements, "cardigan").layer;
    const coatLayer = spotOf(placements, "coat").layer;

    expect(cardiganLayer).toBeGreaterThan(shirtLayer);
    expect(coatLayer).toBeGreaterThan(cardiganLayer);
    expect(new Set([shirtLayer, cardiganLayer, coatLayer]).size).toBe(3);
  });

  test("puts a second top at the same depth beside the body", () => {
    const placements = placeOnCanvas([jacket, blazer]);

    expect(spotOf(placements, "blazer").centerX).toBeLessThan(spotOf(placements, "jacket").centerX);
    expect(spotOf(placements, "blazer")).toBe(placeOnCanvas([shirt, tee])[1].spot);
  });

  test("gives a hat and a necklace each its own spot, off the accessory column", () => {
    const placements = placeOnCanvas([
      product("hat", "accessory", "hat"),
      product("necklace", "accessory", "necklace"),
    ]);

    const column = placeOnCanvas([product("plain", "accessory")])[0].spot;

    const hatSpot = spotOf(placements, "hat");
    const necklaceSpot = spotOf(placements, "necklace");

    expect(hatSpot).not.toBe(necklaceSpot);
    expect(hatSpot.centerX).not.toBe(column.centerX);
    expect(necklaceSpot.centerX).not.toBe(column.centerX);
    expect(hatSpot.anchor.y).toBeLessThan(necklaceSpot.anchor.y);
  });

  test("puts an unlabeled accessory, one with no spot of its own, and a second hat in the column", () => {
    const [beret, capInColumn] = placeOnCanvas([
      product("beret", "accessory", "hat"),
      product("cap", "accessory", "hat"),
    ]);

    const [unlabeled] = placeOnCanvas([product("unlabeled", "accessory")]);
    const [gloves] = placeOnCanvas([product("gloves", "accessory", "gloves")]);

    expect(beret.spot).not.toBe(capInColumn.spot);
    expect(unlabeled.spot).toBe(capInColumn.spot);
    expect(gloves.spot).toBe(capInColumn.spot);
  });
});

describe("secondary types", () => {
  test("cover every type the API sends", () => {
    // Accessories with no spot of their own fall back to the column, so no table lists them all.
    const accessoryTypes = [
      "hat",
      "scarf",
      "gloves",
      "belt",
      "bag",
      "necklace",
      "earrings",
      "bracelet",
      "ring",
      "watch",
      "sunglasses",
    ];

    // A tank stays at depth 0 like a plain top, so TOP_DEPTHS leaves it out.
    const sorted = [...Object.keys(TOP_DEPTHS), "tank", ...OVERLAY_DRESS_TYPES, ...accessoryTypes];

    expect(sorted.toSorted()).toEqual(
      zProductResponse.shape.secondary_type.unwrap().options.toSorted(),
    );
  });
});

// Mirrors the API's filter: a listed type must match, an excluded one must not, and null is never excluded.
function filterKeeps(filter: ReturnType<typeof cardFilter>, candidate: Product) {
  if (filter.slot !== candidate.slot) {
    return false;
  }

  const type = candidate.secondary_type;

  if (filter.secondary_type !== undefined && !filter.secondary_type.some((kept) => kept === type)) {
    return false;
  }

  return !(filter.exclude_secondary_type ?? []).some((excluded) => excluded === type);
}

const slots = zProductResponse.shape.slot.options;

const secondaryTypes = [null, ...zProductResponse.shape.secondary_type.unwrap().options];

const topSecondaryTypes = [
  null,
  ...zListBirdieAndClaireProductsQuery.shape.secondary_type.unwrap().element.options,
];

describe("cards", () => {
  test("JACKET_TYPES is every top that draws at depth 2 or more", () => {
    const outerwear = Object.entries(TOP_DEPTHS)
      .filter(([, depth]) => (depth ?? 0) >= 2)
      .map(([type]) => type);

    expect([...JACKET_TYPES].toSorted()).toEqual(outerwear.toSorted());
  });

  test("show in the Figma's order, each once", () => {
    expect(OUTFIT_CARDS.map((card) => card.title)).toEqual([
      "Jacket",
      "Top",
      "Bottoms",
      "Shoes",
      "Accessory",
      "Dress",
    ]);
  });

  test("every top secondary type, and null, lands on exactly one top card", () => {
    const topCards = OUTFIT_CARDS.filter((card) => card.slot === "top");

    for (const type of topSecondaryTypes) {
      const top = product(`top-${type}`, "top", type);
      const holders = topCards.filter((card) => filterKeeps(cardFilter(card.id), top));

      expect(holders.map((card) => card.id)).toEqual([cardFor(top)]);
    }
  });

  test("a card's filter keeps a product exactly when the product is on that card", () => {
    for (const slot of slots) {
      for (const type of secondaryTypes) {
        const candidate = product(`${slot}-${type}`, slot, type);

        for (const card of OUTFIT_CARDS) {
          expect({
            card: card.id,
            slot,
            type,
            kept: filterKeeps(cardFilter(card.id), candidate),
          }).toEqual({
            card: card.id,
            slot,
            type,
            kept: cardFor(candidate) === card.id,
          });
        }
      }
    }
  });

  test("a jacket type goes on the Jacket card and every other top on the Top card", () => {
    expect(cardFor(jacket)).toBe("jacket");
    expect(cardFor(coat)).toBe("jacket");
    expect(cardFor(blazer)).toBe("jacket");
    expect(cardFor(product("poncho", "top", "poncho"))).toBe("jacket");
    expect(cardFor(cardigan)).toBe("top");
    expect(cardFor(product("sweater", "top", "sweater"))).toBe("top");
    expect(cardFor(product("vest", "top", "vest"))).toBe("top");
    expect(cardFor(shirt)).toBe("top");
    expect(cardFor(dress)).toBe("one_piece");
  });

  test("the Jacket and Top pickers split the top slot by JACKET_TYPES", () => {
    const jacketTypes = [...JACKET_TYPES];

    expect(cardFilter("jacket")).toEqual({ slot: "top", secondary_type: jacketTypes });
    expect(cardFilter("top")).toEqual({ slot: "top", exclude_secondary_type: jacketTypes });
    expect(cardFilter("shoe")).toEqual({ slot: "shoe" });
  });
});
