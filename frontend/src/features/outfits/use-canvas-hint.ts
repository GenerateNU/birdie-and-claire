import { useEffect, useState } from "react";

import { readStoredFlag, storeFlag } from "@/lib/stored-flag";

const STORAGE_KEY = "outfit-canvas-hint-seen";

/** Shown while the outfit has pieces, until `markSeen` is called once in this browser. */
export function useCanvasHint(hasPieces: boolean) {
  const [seen, setSeen] = useState(() => readStoredFlag(STORAGE_KEY));

  useEffect(() => {
    if (seen) {
      storeFlag(STORAGE_KEY, true);
    }
  }, [seen]);

  return { visible: hasPieces && !seen, markSeen: () => setSeen(true) };
}
