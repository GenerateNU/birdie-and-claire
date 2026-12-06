import { useReducer } from "react";

import { OVERLAY_DRESS_TYPES, type Product } from "@/features/outfits/outfit-items";

/**
 * A product in the draft. `original` is the product that first held its spot, when the editor
 * loaded or when the spot was added; its id identifies the spot through swaps. `hidden` keeps the
 * spot off the canvas while editing. It isn't saved, so a saved outfit shows every product.
 */
export type DraftItem = { product: Product; original: Product; hidden: boolean };

type DraftState = {
  baseline: Product[];
  items: DraftItem[];
  past: DraftItem[][];
  future: DraftItem[][];
};

type DraftAction =
  | { type: "add"; product: Product }
  | { type: "swap"; originId: string; product: Product }
  | { type: "remove"; originId: string }
  | { type: "setHidden"; productId: string; hidden: boolean }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; baseline: Product[] };

export function initialDraft(baseline: Product[]): DraftState {
  const items = baseline.map((product) => ({ product, original: product, hidden: false }));

  return { baseline, items, past: [], future: [] };
}

function edit(state: DraftState, items: DraftItem[]): DraftState {
  return { ...state, items, past: [...state.past, state.items], future: [] };
}

// Adding or swapping in either side of a clash clears the other.
function clashes(added: Product, existing: Product) {
  if (added.slot === "one_piece") {
    return clashesWithOnePiece(added, existing);
  }

  return existing.slot === "one_piece" && clashesWithOnePiece(existing, added);
}

// A one-piece clears bottoms and one-pieces, and a regular dress (null) also clears plain tops.
function clashesWithOnePiece(onePiece: Product, other: Product) {
  if (other.slot === "bottom" || other.slot === "one_piece") {
    return true;
  }

  return (
    other.slot === "top" &&
    other.secondary_type === null &&
    !OVERLAY_DRESS_TYPES.has(onePiece.secondary_type)
  );
}

export function draftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.type) {
    case "add": {
      if (state.items.some((item) => item.product.id === action.product.id)) {
        return state;
      }

      const kept = state.items.filter((item) => !clashes(action.product, item.product));

      return edit(state, [
        ...kept,
        { product: action.product, original: action.product, hidden: false },
      ]);
    }

    case "swap": {
      const index = state.items.findIndex((item) => item.original.id === action.originId);
      const alreadyInDraft = state.items.some((item) => item.product.id === action.product.id);

      if (index === -1 || alreadyInDraft) {
        return state;
      }

      // Hiding belongs to the spot, so a hidden spot stays hidden with its new product.
      const items = state.items
        .map((item, itemIndex) =>
          itemIndex === index ? { ...item, product: action.product } : item,
        )
        .filter((item, itemIndex) => itemIndex === index || !clashes(action.product, item.product));

      return edit(state, items);
    }

    case "remove": {
      const items = state.items.filter((item) => item.original.id !== action.originId);

      if (items.length === state.items.length) {
        return state;
      }

      return edit(state, items);
    }

    // By product, not spot: a product swapped out and added back shares its old spot's original.
    case "setHidden": {
      const target = state.items.find((item) => item.product.id === action.productId);

      if (target === undefined || target.hidden === action.hidden) {
        return state;
      }

      return edit(
        state,
        state.items.map((item) => (item === target ? { ...item, hidden: action.hidden } : item)),
      );
    }

    case "undo": {
      const previous = state.past.at(-1);

      if (previous === undefined) {
        return state;
      }

      return {
        ...state,
        items: previous,
        past: state.past.slice(0, -1),
        future: [state.items, ...state.future],
      };
    }

    case "redo": {
      const [next, ...future] = state.future;

      if (next === undefined) {
        return state;
      }

      return { ...state, items: next, past: [...state.past, state.items], future };
    }

    case "reset":
      return initialDraft(action.baseline);
  }
}

export function hasSameProducts(items: DraftItem[], baseline: Product[]) {
  const baselineIds = new Set(baseline.map((product) => product.id));

  return (
    items.length === baselineIds.size && items.every((item) => baselineIds.has(item.product.id))
  );
}

/**
 * Holds the unsaved edits to an outfit, with undo and redo. Starts over from `saved` whenever its
 * products change, which happens when a save replaces the cached outfit.
 */
export function useOutfitDraft(saved: { products: Product[] }) {
  const [state, dispatch] = useReducer(draftReducer, saved.products, initialDraft);

  // Compared by reference: the query cache hands back the same array until the outfit changes.
  // Dispatching during render restarts it with the reset state, before anything stale paints.
  if (state.baseline !== saved.products) {
    dispatch({ type: "reset", baseline: saved.products });
  }

  return {
    items: state.items,
    shownItems: state.items.filter((item) => !item.hidden),
    hiddenItems: state.items.filter((item) => item.hidden),
    add: (product: Product) => dispatch({ type: "add", product }),
    swap: (originId: string, product: Product) => dispatch({ type: "swap", originId, product }),
    remove: (originId: string) => dispatch({ type: "remove", originId }),
    setHidden: (productId: string, hidden: boolean) =>
      dispatch({ type: "setHidden", productId, hidden }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    // Hiding isn't saved, so a draft that only hid pieces has nothing to lose on leaving.
    isDirty: !hasSameProducts(state.items, state.baseline),
  };
}
