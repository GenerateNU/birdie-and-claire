import { useState } from "react";

/**
 * What a dialog is open for, and whether it shows. Hiding keeps the target until the dialog reports
 * it has closed, so the dialog stays mounted through its fade out, and the next opening mounts it
 * fresh. Render the dialog while `target` is set, with `open`, `hide` as its onClose, and
 * `clear` as its onClosed.
 */
export function useDialog<T>() {
  const [target, setTarget] = useState<T | null>(null);
  const [open, setOpen] = useState(false);

  return {
    target,
    open,
    show: (next: T) => {
      setTarget(next);
      setOpen(true);
    },
    hide: () => setOpen(false),
    clear: () => setTarget(null),
  };
}
