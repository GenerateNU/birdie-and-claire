import { useEffect, useState } from "react";

const STORAGE_KEY = "outfit-editor-tour-seen";

function readSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/** Open on the first visit to the editor in this browser, and whenever `show` is called. */
export function useEditorTour() {
  const [open, setOpen] = useState(() => !readSeen());

  // Seen once it opens, so a reload partway through doesn't show it again.
  useEffect(() => {
    if (!open) {
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Storage can be blocked, so the tour opens again on the next visit.
    }
  }, [open]);

  return { open, show: () => setOpen(true), close: () => setOpen(false) };
}
