import { useSyncExternalStore } from "react";

const STORAGE_KEY = "sidebar-collapsed";

// One store for every AppSidebar. Home and the _nav layout each mount their own, so state kept in
// the component would reset when the user moves between them.
const listeners = new Set<() => void>();

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

let collapsed = readStored();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function toggle() {
  collapsed = !collapsed;

  try {
    localStorage.setItem(STORAGE_KEY, String(collapsed));
  } catch {
    // Storage can be blocked, and the sidebar still works for this visit.
  }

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
