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
  | { type: "dropRemovedSpots"; remainingOriginIds: string[] };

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

    case "dropRemovedSpots": {
      const panelGone =
        state.panel !== null &&
        "originId" in state.panel &&
        !action.remainingOriginIds.includes(state.panel.originId);

      if (panelGone) {
        return noSelection;
      }

      const selectionGone =
        state.selectedOriginId !== null &&
        !action.remainingOriginIds.includes(state.selectedOriginId);

      if (selectionGone) {
        return { ...state, selectedOriginId: null };
      }

      return state;
    }
  }
}

/** Which canvas item is selected, and what the side panel edits. */
export function useEditorSelection(items: DraftItem[]) {
  const [state, dispatch] = useReducer(selectionReducer, noSelection);
  const remainingOriginIds = items.map((item) => item.original.id);
  const pruned = selectionReducer(state, { type: "dropRemovedSpots", remainingOriginIds });

  // A removed spot leaves nothing to select or edit. Dispatching during render applies it before
  // anything stale paints.
  if (pruned !== state) {
    dispatch({ type: "dropRemovedSpots", remainingOriginIds });
  }

  return {
    selectedOriginId: pruned.selectedOriginId,
    panel: pruned.panel,
    select: (originId: string | null) => dispatch({ type: "select", originId }),
    highlight: (originId: string | null) => dispatch({ type: "highlight", originId }),
    openCard: (card: OutfitCard) => dispatch({ type: "openCard", card }),
  };
}
