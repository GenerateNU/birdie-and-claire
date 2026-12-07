import { useEffect, useState } from "react";

/** True once `flag` has stayed true for `delayMs`, so a note about a slow wait shows only when the
 * wait is actually slow. */
export function useDelayedFlag(flag: boolean, delayMs: number): boolean {
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    if (!flag) {
      setDelayed(false);

      return;
    }

    const timer = setTimeout(() => setDelayed(true), delayMs);

    return () => clearTimeout(timer);
  }, [flag, delayMs]);

  return delayed;
}
