// Storage can be blocked, as in some private windows. Reading then gives false, and writing does
// nothing, so whatever the flag remembers starts over on the next visit.

/** A true or false remembered in this browser. */
export function readStoredFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

export function storeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Blocked storage, as above.
  }
}
