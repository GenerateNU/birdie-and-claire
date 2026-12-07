import { useEffect, useState } from "react";

import { readStoredFlag, storeFlag } from "@/lib/stored-flag";

const STORAGE_KEY = "outfit-editor-tour-seen";

// The editor fades in first, so a first-visit tour doesn't open on the same frame as the page.
const FIRST_VISIT_DELAY_MS = 400;

/** Open on the first visit to the editor in this browser, and whenever `show` is called. */
export function useEditorTour() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (readStoredFlag(STORAGE_KEY)) {
      return;
    }

    const timer = setTimeout(() => setOpen(true), FIRST_VISIT_DELAY_MS);

    return () => clearTimeout(timer);
  }, []);

  // Seen once it opens, so a reload partway through doesn't show it again.
  useEffect(() => {
    if (open) {
      storeFlag(STORAGE_KEY, true);
    }
  }, [open]);

  return { open, show: () => setOpen(true), close: () => setOpen(false) };
}
