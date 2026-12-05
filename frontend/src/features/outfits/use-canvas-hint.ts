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
 * Whether to show the canvas hint: while the canvas has pieces, until the user first selects one,
 * then never again in this browser. Selecting from the slot cards or Swap counts too.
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
