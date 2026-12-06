import { describe, expect, test } from "bun:test";

import { selectionReducer } from "@/features/outfits/editor-selection";

const nothing = { selectedOriginId: null, panel: null };

const onShirt = { selectedOriginId: "shirt", panel: { originId: "shirt" } };

const panelOnShirt = { selectedOriginId: null, panel: { originId: "shirt" } };

describe("select", () => {
  test("an item selects it and opens its spot in the panel", () => {
    expect(selectionReducer(nothing, { type: "select", originId: "shirt" })).toEqual(onShirt);
  });

  test("another item moves both", () => {
    const state = selectionReducer(onShirt, { type: "select", originId: "jeans" });

    expect(state).toEqual({ selectedOriginId: "jeans", panel: { originId: "jeans" } });
  });

  test("null clears the selection and the panel", () => {
    const state = selectionReducer(onShirt, { type: "select", originId: null });

    expect(state).toEqual(nothing);
  });

  test("null clears the panel left open by a swap", () => {
    const state = selectionReducer(panelOnShirt, { type: "select", originId: null });

    expect(state).toEqual(nothing);
  });
});

describe("highlight", () => {
  test("selects the item and leaves the panel on the slot cards", () => {
    const state = selectionReducer(nothing, { type: "highlight", originId: "shirt" });

    expect(state).toEqual({ selectedOriginId: "shirt", panel: null });
  });

  test("null clears the selection", () => {
    const state = selectionReducer(
      { selectedOriginId: "shirt", panel: null },
      { type: "highlight", originId: null },
    );

    expect(state).toEqual(nothing);
  });
});

describe("openCard", () => {
  test("opens the empty card and clears the selection", () => {
    const state = selectionReducer(onShirt, { type: "openCard", card: "jacket" });

    expect(state).toEqual({ selectedOriginId: null, panel: { card: "jacket" } });
  });
});

describe("afterSwap", () => {
  test("clears the selection and keeps the panel", () => {
    const state = selectionReducer(onShirt, { type: "afterSwap" });

    expect(state).toEqual(panelOnShirt);
  });
});

describe("afterAdd", () => {
  test("moves the panel from the card onto the added spot", () => {
    const onShoeCard = { selectedOriginId: null, panel: { card: "shoe" as const } };

    const state = selectionReducer(onShoeCard, { type: "afterAdd", originId: "boots" });

    expect(state).toEqual({ selectedOriginId: null, panel: { originId: "boots" } });
  });
});

describe("dropUnavailableSpots", () => {
  test("clears both when the panel's spot is gone", () => {
    const state = selectionReducer(onShirt, {
      type: "dropUnavailableSpots",
      draftOriginIds: ["jeans"],
      shownOriginIds: ["jeans"],
    });

    expect(state).toEqual(nothing);
  });

  test("clears both when the panel's spot is gone and nothing is selected", () => {
    const state = selectionReducer(panelOnShirt, {
      type: "dropUnavailableSpots",
      draftOriginIds: ["jeans"],
      shownOriginIds: ["jeans"],
    });

    expect(state).toEqual(nothing);
  });

  test("keeps an empty card open", () => {
    const onShoeCard = { selectedOriginId: null, panel: { card: "shoe" as const } };

    const state = selectionReducer(onShoeCard, {
      type: "dropUnavailableSpots",
      draftOriginIds: [],
      shownOriginIds: [],
    });

    expect(state).toBe(onShoeCard);
  });

  test("clears a highlight whose spot is gone", () => {
    const state = selectionReducer(
      { selectedOriginId: "shirt", panel: null },
      { type: "dropUnavailableSpots", draftOriginIds: ["jeans"], shownOriginIds: ["jeans"] },
    );

    expect(state).toEqual(nothing);
  });

  test("returns the same state while every spot remains", () => {
    const state = selectionReducer(onShirt, {
      type: "dropUnavailableSpots",
      draftOriginIds: ["shirt", "jeans"],
      shownOriginIds: ["shirt", "jeans"],
    });

    expect(state).toBe(onShirt);
  });

  test("clears a hidden spot's selection and keeps its picker open", () => {
    const state = selectionReducer(onShirt, {
      type: "dropUnavailableSpots",
      draftOriginIds: ["shirt", "jeans"],
      shownOriginIds: ["jeans"],
    });

    expect(state).toEqual(panelOnShirt);
  });
});
