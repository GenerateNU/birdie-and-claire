import { useEffect, useState } from "react";

const STORAGE_KEY = "outfit-canvas-hint-seen";

function readSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/** Shown while the outfit has pieces, until `markSeen` is called once in this browser. */
export function useCanvasHint(hasPieces: boolean) {
  const [seen, setSeen] = useState(readSeen);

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

  return { visible: hasPieces && !seen, markSeen: () => setSeen(true) };
}
