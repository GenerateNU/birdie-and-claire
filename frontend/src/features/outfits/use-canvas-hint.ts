import { useEffect, useState } from "react";

const STORAGE_KEY = "outfit-canvas-hint-seen";

function readSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

type CanvasHintState = { hasPieces: boolean; pieceSelected: boolean };

/**
 * Shown until the user first selects a piece, in this browser. Selecting via Swap counts too, except
 * on a hidden piece, which can't be selected.
 */
export function useCanvasHint({ hasPieces, pieceSelected }: CanvasHintState): boolean {
  const [seen, setSeen] = useState(readSeen);

  if (pieceSelected && !seen) {
    setSeen(true);
  }

  useEffect(() => {
    if (!seen) {
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Storage can be blocked, so the hint comes back on the next visit.
    }
  }, [seen]);

  return hasPieces && !seen;
}
