import { useSyncExternalStore } from "react";

import { readStoredFlag, storeFlag } from "@/lib/stored-flag";

const STORAGE_KEY = "sidebar-collapsed";

// One store for every AppSidebar. Home and the _nav layout each mount their own, so state kept in
// the component would reset when the user moves between them.
const listeners = new Set<() => void>();

let collapsed = readStoredFlag(STORAGE_KEY);

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function toggle() {
  collapsed = !collapsed;
  storeFlag(STORAGE_KEY, collapsed);

  listeners.forEach((listener) => listener());
}

/** Whether the sidebar is collapsed, kept across pages and reloads. */
export function useSidebarCollapsed() {
  const isCollapsed = useSyncExternalStore(
    subscribe,
    () => collapsed,
    () => false,
  );

  return { collapsed: isCollapsed, toggle };
}
