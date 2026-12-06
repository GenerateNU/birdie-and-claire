import { useReducer } from "react";

import type { DraftItem } from "@/features/outfits/outfit-draft";
import type { OutfitCard } from "@/features/outfits/outfit-items";

/** What the side panel edits: a spot in the draft, or an empty card to fill. */
type PanelTarget = { originId: string } | { card: OutfitCard };

type SelectionState = {
  selectedOriginId: string | null;
  panel: PanelTarget | null;
};

type SelectionAction =
  | { type: "select"; originId: string | null }
  | { type: "highlight"; originId: string | null }
  | { type: "openCard"; card: OutfitCard }
  | { type: "afterSwap" }
  | { type: "afterAdd"; originId: string }
  | { type: "dropUnavailableSpots"; draftOriginIds: string[]; shownOriginIds: string[] };

const noSelection: SelectionState = { selectedOriginId: null, panel: null };

export function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  switch (action.type) {
    case "select":
      if (action.originId === null) {
        return noSelection;
      }

      return { selectedOriginId: action.originId, panel: { originId: action.originId } };

    // From the slot cards: selects the piece on the canvas without opening its picker.
    case "highlight":
      return { ...state, selectedOriginId: action.originId };

    case "openCard":
      return { selectedOriginId: null, panel: { card: action.card } };

    case "afterSwap":
      return { ...state, selectedOriginId: null };

    // The added product is its spot's original, so the panel moves onto that spot and the next
    // pick swaps it instead of adding another.
    case "afterAdd":
      return { selectedOriginId: null, panel: { originId: action.originId } };

    // The panel needs its spot in the draft, and the selection needs its spot shown on the canvas.
    // So Swap on a hidden piece's card opens its picker without selecting it.
    case "dropUnavailableSpots": {
      const panelGone =
        state.panel !== null &&
        "originId" in state.panel &&
        !action.draftOriginIds.includes(state.panel.originId);

      if (panelGone) {
        return noSelection;
      }

      const selectionGone =
        state.selectedOriginId !== null && !action.shownOriginIds.includes(state.selectedOriginId);

      if (selectionGone) {
        return { ...state, selectedOriginId: null };
      }

      return state;
    }
  }
}

/**
 * Which canvas item is selected, and what the side panel edits. This hook keeps the selection on a
 * shown spot and the panel on a spot in the draft. The panel outlives the selection after a swap or
 * an add, and on a hidden spot, so the user can keep picking for that spot.
 */
export function useEditorSelection(items: DraftItem[], shownItems: DraftItem[]) {
  const [state, dispatch] = useReducer(selectionReducer, noSelection);

  const dropAction: SelectionAction = {
    type: "dropUnavailableSpots",
    draftOriginIds: items.map((item) => item.original.id),
    shownOriginIds: shownItems.map((item) => item.original.id),
  };

  const pruned = selectionReducer(state, dropAction);

  // A removed spot leaves nothing to select or edit, and a hidden one nothing to select.
  // Dispatching during render applies it before anything stale paints.
  if (pruned !== state) {
    dispatch(dropAction);
  }

  return {
    selectedOriginId: pruned.selectedOriginId,
    panel: pruned.panel,
    select: (originId: string | null) => dispatch({ type: "select", originId }),
    highlight: (originId: string | null) => dispatch({ type: "highlight", originId }),
    openCard: (card: OutfitCard) => dispatch({ type: "openCard", card }),
    afterSwap: () => dispatch({ type: "afterSwap" }),
    afterAdd: (originId: string) => dispatch({ type: "afterAdd", originId }),
  };
}
