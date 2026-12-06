import { describe, expect, test } from "bun:test";

import { draftReducer, hasSameProducts, initialDraft } from "@/features/outfits/outfit-draft";
import type { Product } from "@/features/outfits/outfit-items";

function product(
  id: string,
  title: string,
  slot: Product["slot"] = "top",
  secondaryType: Product["secondary_type"] = null,
): Product {
  return {
    id,
    title,
    slot,
    secondary_type: secondaryType,
    handle: id,
    source: "birdie_and_claire",
    image_url: null,
  };
}

const shirt = product("shirt", "Shirt");

const jeans = product("jeans", "Jeans");

const boots = product("boots", "Boots", "shoe");

const sweater = product("sweater", "Sweater");

const trousers = product("trousers", "Trousers", "bottom");

const dress = product("dress", "Dress", "one_piece");

const cardigan = product("cardigan", "Cardigan", "top", "cardigan");

// The store doesn't sell a jacket yet.
const jacket = product("jacket", "Jacket", "top", "jacket");

const pinafore = product("pinafore", "Pinafore", "one_piece", "pinafore");

const sundress = product("sundress", "Sundress", "one_piece");

const crewneck = product("crewneck", "Crewneck", "top", "sweater");

function productIds(state: ReturnType<typeof initialDraft>) {
  return state.items.map((item) => item.product.id);
}

describe("initialDraft", () => {
  test("keeps the API order and makes each item its own original", () => {
    const state = initialDraft([shirt, jeans, boots]);

    expect(productIds(state)).toEqual(["shirt", "jeans", "boots"]);
    expect(state.items.map((item) => item.original)).toEqual([shirt, jeans, boots]);
  });
});

describe("add", () => {
  test("fills an empty draft with a new spot", () => {
    const state = draftReducer(initialDraft([]), { type: "add", product: shirt });

    expect(state.items).toEqual([{ product: shirt, original: shirt, hidden: false }]);
  });

  test("ignores a product that is already in the draft", () => {
    const start = initialDraft([shirt]);

    expect(draftReducer(start, { type: "add", product: shirt })).toBe(start);
  });

  test("a one-piece clears the top and bottom", () => {
    const start = initialDraft([shirt, trousers, boots]);

    const state = draftReducer(start, { type: "add", product: dress });

    expect(productIds(state)).toEqual(["boots", "dress"]);
  });

  test("a top or bottom clears the one-piece", () => {
    const start = initialDraft([dress]);

    expect(productIds(draftReducer(start, { type: "add", product: trousers }))).toEqual([
      "trousers",
    ]);
  });

  test("a regular dress keeps a cardigan and clears a plain top", () => {
    const start = initialDraft([shirt, cardigan]);

    const state = draftReducer(start, { type: "add", product: dress });

    expect(productIds(state)).toEqual(["cardigan", "dress"]);
  });

  test("a plain top clears a regular dress", () => {
    const start = initialDraft([dress]);

    expect(productIds(draftReducer(start, { type: "add", product: shirt }))).toEqual(["shirt"]);
  });

  test("a jacket goes over a dress already in the draft", () => {
    const start = initialDraft([dress]);

    expect(productIds(draftReducer(start, { type: "add", product: jacket }))).toEqual([
      "dress",
      "jacket",
    ]);
  });

  test("a jacket and a plain top sit together", () => {
    const state = draftReducer(initialDraft([shirt]), { type: "add", product: jacket });

    expect(productIds(state)).toEqual(["shirt", "jacket"]);
  });

  test("a regular dress keeps a jacket and clears the plain top under it", () => {
    const state = draftReducer(initialDraft([shirt, jacket]), { type: "add", product: dress });

    expect(productIds(state)).toEqual(["jacket", "dress"]);
  });

  test("a jacket and a sweater both go over a regular dress", () => {
    const sweaterAdded = draftReducer(initialDraft([dress]), { type: "add", product: crewneck });
    const state = draftReducer(sweaterAdded, { type: "add", product: jacket });

    expect(productIds(state)).toEqual(["dress", "crewneck", "jacket"]);
  });

  test("a pinafore keeps a plain top, and a plain top keeps a pinafore", () => {
    const pinaforeAdded = draftReducer(initialDraft([shirt]), { type: "add", product: pinafore });
    const shirtAdded = draftReducer(initialDraft([pinafore]), { type: "add", product: shirt });

    expect(productIds(pinaforeAdded)).toEqual(["shirt", "pinafore"]);
    expect(productIds(shirtAdded)).toEqual(["pinafore", "shirt"]);
  });

  test("every dress clears a bottom, and a bottom clears every dress", () => {
    const pinaforeAdded = draftReducer(initialDraft([trousers, cardigan]), {
      type: "add",
      product: pinafore,
    });

    const trousersAdded = draftReducer(initialDraft([pinafore, cardigan]), {
      type: "add",
      product: trousers,
    });

    expect(productIds(pinaforeAdded)).toEqual(["cardigan", "pinafore"]);
    expect(productIds(trousersAdded)).toEqual(["cardigan", "trousers"]);
  });

  test("an unlabeled top counts as a plain top and an unlabeled one-piece as a regular dress", () => {
    const unlabeledTop = product("unlabeled-top", "Top", "top", null);
    const unlabeledDress = product("unlabeled-dress", "Dress", "one_piece", null);

    const state = draftReducer(initialDraft([unlabeledTop, cardigan]), {
      type: "add",
      product: unlabeledDress,
    });

    expect(productIds(state)).toEqual(["cardigan", "unlabeled-dress"]);
  });

  test("a second one-piece replaces the first", () => {
    const state = draftReducer(initialDraft([dress, boots]), { type: "add", product: sundress });

    expect(productIds(state)).toEqual(["boots", "sundress"]);
  });

  test("undo brings back what the one-piece cleared", () => {
    const added = draftReducer(initialDraft([shirt, trousers]), { type: "add", product: dress });

    expect(productIds(draftReducer(added, { type: "undo" }))).toEqual(["shirt", "trousers"]);
  });

  test("a one-piece clears a hidden top too", () => {
    const hidden = draftReducer(initialDraft([shirt, boots]), {
      type: "setHidden",
      productId: "shirt",
      hidden: true,
    });

    const state = draftReducer(hidden, { type: "add", product: dress });

    expect(productIds(state)).toEqual(["boots", "dress"]);
  });
});

describe("swap", () => {
  test("replaces the item in its spot and keeps its original", () => {
    const state = draftReducer(initialDraft([shirt, jeans]), {
      type: "swap",
      originId: "shirt",
      product: sweater,
    });

    expect(state.items[0]).toEqual({ product: sweater, original: shirt, hidden: false });
    expect(productIds(state)).toEqual(["sweater", "jeans"]);
  });

  test("keeps the original across a second swap of the same spot", () => {
    const once = draftReducer(initialDraft([shirt, jeans]), {
      type: "swap",
      originId: "shirt",
      product: sweater,
    });

    const twice = draftReducer(once, { type: "swap", originId: "shirt", product: boots });

    expect(twice.items[0]).toEqual({ product: boots, original: shirt, hidden: false });
  });

  test("ignores a product that is already in the draft", () => {
    const start = initialDraft([shirt, jeans]);

    expect(draftReducer(start, { type: "swap", originId: "shirt", product: jeans })).toBe(start);
    expect(draftReducer(start, { type: "swap", originId: "shirt", product: shirt })).toBe(start);
  });

  test("keeps a hidden spot hidden", () => {
    const hidden = draftReducer(initialDraft([shirt, jeans]), {
      type: "setHidden",
      productId: "shirt",
      hidden: true,
    });

    const state = draftReducer(hidden, { type: "swap", originId: "shirt", product: sweater });

    expect(state.items[0]).toEqual({ product: sweater, original: shirt, hidden: true });
  });
});

describe("swap clears what clashes with the new product", () => {
  test("a cardigan swapped for a plain top clears a regular dress", () => {
    const state = draftReducer(initialDraft([dress, cardigan]), {
      type: "swap",
      originId: "cardigan",
      product: shirt,
    });

    expect(state.items).toEqual([{ product: shirt, original: cardigan, hidden: false }]);
  });

  test("a pinafore swapped for a regular dress clears a plain top", () => {
    const state = draftReducer(initialDraft([pinafore, shirt]), {
      type: "swap",
      originId: "pinafore",
      product: dress,
    });

    expect(state.items).toEqual([{ product: dress, original: pinafore, hidden: false }]);
  });

  test("a cardigan swapped for a sweater keeps a regular dress", () => {
    const state = draftReducer(initialDraft([dress, cardigan]), {
      type: "swap",
      originId: "cardigan",
      product: crewneck,
    });

    expect(productIds(state)).toEqual(["dress", "crewneck"]);
  });

  test("one undo brings back the swapped and the cleared pieces", () => {
    const start = initialDraft([dress, cardigan]);
    const swapped = draftReducer(start, { type: "swap", originId: "cardigan", product: shirt });

    expect(draftReducer(swapped, { type: "undo" }).items).toEqual(start.items);
  });

  test("a one-piece swapped for another one-piece leaves just the new one", () => {
    const state = draftReducer(initialDraft([dress]), {
      type: "swap",
      originId: "dress",
      product: sundress,
    });

    expect(state.items).toEqual([{ product: sundress, original: dress, hidden: false }]);
  });
});

describe("remove", () => {
  test("drops the item", () => {
    const state = draftReducer(initialDraft([shirt, jeans]), { type: "remove", originId: "jeans" });

    expect(productIds(state)).toEqual(["shirt"]);
  });

  test("can empty the draft", () => {
    const state = draftReducer(initialDraft([shirt]), { type: "remove", originId: "shirt" });

    expect(state.items).toEqual([]);
  });
});

describe("setHidden", () => {
  test("hides and shows a spot, each as its own undo step", () => {
    const start = initialDraft([shirt, jeans]);
    const hidden = draftReducer(start, { type: "setHidden", productId: "shirt", hidden: true });
    const shown = draftReducer(hidden, { type: "setHidden", productId: "shirt", hidden: false });

    expect(hidden.items[0]).toEqual({ product: shirt, original: shirt, hidden: true });
    expect(draftReducer(shown, { type: "undo" }).items).toEqual(hidden.items);
    expect(draftReducer(hidden, { type: "undo" }).items).toEqual(start.items);
  });

  test("ignores a spot already in that state or not in the draft", () => {
    const start = initialDraft([shirt]);

    expect(draftReducer(start, { type: "setHidden", productId: "shirt", hidden: false })).toBe(
      start,
    );
    expect(draftReducer(start, { type: "setHidden", productId: "jeans", hidden: true })).toBe(
      start,
    );
  });

  test("hides the product asked for when it was swapped out and added back", () => {
    const swapped = draftReducer(initialDraft([shirt]), {
      type: "swap",
      originId: "shirt",
      product: sweater,
    });

    const readded = draftReducer(swapped, { type: "add", product: shirt });

    const state = draftReducer(readded, { type: "setHidden", productId: "shirt", hidden: true });

    expect(state.items.map((item) => [item.product.id, item.hidden])).toEqual([
      ["sweater", false],
      ["shirt", true],
    ]);
  });
});

describe("undo and redo", () => {
  test("step back and forward through edits", () => {
    const start = initialDraft([shirt, jeans]);
    const swapped = draftReducer(start, { type: "swap", originId: "shirt", product: sweater });
    const removed = draftReducer(swapped, { type: "remove", originId: "jeans" });

    const undoneOnce = draftReducer(removed, { type: "undo" });
    const undoneTwice = draftReducer(undoneOnce, { type: "undo" });
    const redone = draftReducer(undoneTwice, { type: "redo" });

    expect(undoneOnce.items).toEqual(swapped.items);
    expect(undoneTwice.items).toEqual(start.items);
    expect(undoneTwice.past).toEqual([]);
    expect(redone.items).toEqual(swapped.items);
  });

  test("a new edit clears the future", () => {
    const swapped = draftReducer(initialDraft([shirt, jeans]), {
      type: "swap",
      originId: "shirt",
      product: sweater,
    });

    const undone = draftReducer(swapped, { type: "undo" });
    const removed = draftReducer(undone, { type: "remove", originId: "jeans" });

    expect(removed.future).toEqual([]);
  });

  test("do nothing with an empty history", () => {
    const start = initialDraft([shirt]);

    expect(draftReducer(start, { type: "undo" })).toBe(start);
    expect(draftReducer(start, { type: "redo" })).toBe(start);
  });
});

describe("reset", () => {
  test("takes the new baseline and clears history", () => {
    const swapped = draftReducer(initialDraft([shirt, jeans]), {
      type: "swap",
      originId: "shirt",
      product: sweater,
    });

    const reset = draftReducer(swapped, { type: "reset", baseline: [sweater, jeans] });

    expect(productIds(reset)).toEqual(["sweater", "jeans"]);
    expect(reset.past).toEqual([]);
    expect(reset.future).toEqual([]);
  });
});

describe("hasSameProducts", () => {
  test("is false after a swap and true after swapping back", () => {
    const start = initialDraft([shirt, jeans]);
    const swapped = draftReducer(start, { type: "swap", originId: "shirt", product: sweater });
    const undone = draftReducer(swapped, { type: "undo" });

    expect(hasSameProducts(swapped.items, start.baseline)).toBe(false);
    expect(hasSameProducts(undone.items, start.baseline)).toBe(true);
  });

  test("is false when the draft has fewer items than the baseline", () => {
    const fewer = initialDraft([shirt]).items;

    expect(hasSameProducts(fewer, [shirt, jeans])).toBe(false);
  });

  test("is false after a remove", () => {
    const start = initialDraft([shirt, jeans]);
    const removed = draftReducer(start, { type: "remove", originId: "jeans" });

    expect(hasSameProducts(removed.items, start.baseline)).toBe(false);
  });

  test("ignores hidden pieces", () => {
    const start = initialDraft([shirt, jeans]);
    const hidden = draftReducer(start, { type: "setHidden", productId: "shirt", hidden: true });

    expect(hasSameProducts(hidden.items, start.baseline)).toBe(true);
  });

  test("ignores order", () => {
    const reordered = [...initialDraft([shirt, jeans]).items].reverse();

    expect(hasSameProducts(reordered, [shirt, jeans])).toBe(true);
  });
});
