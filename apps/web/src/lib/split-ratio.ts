/** Saved split positions of tool workspaces: the first pane's share, in percent. */

export const SPLIT_STORAGE_PREFIX = "dk:split:";
export const DEFAULT_RATIO = 50;
export const MIN_RATIO = 20;
export const MAX_RATIO = 80;

export function clampRatio(ratio: number): number {
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, Math.round(ratio)));
}

// When storage is blocked, positions still hold for this page view.
const unsaved = new Map<string, number>();

export function getRatio(id: string): number {
  try {
    const stored = window.localStorage.getItem(SPLIT_STORAGE_PREFIX + id);
    const ratio = stored === null ? NaN : Number.parseFloat(stored);
    return Number.isFinite(ratio) ? clampRatio(ratio) : DEFAULT_RATIO;
  } catch {
    return unsaved.get(id) ?? DEFAULT_RATIO;
  }
}

const listeners = new Set<() => void>();

/** Saves a position. The default removes the saved value. */
export function setRatio(id: string, ratio: number): void {
  const value = clampRatio(ratio);
  unsaved.set(id, value);
  try {
    if (value === DEFAULT_RATIO) window.localStorage.removeItem(SPLIT_STORAGE_PREFIX + id);
    else window.localStorage.setItem(SPLIT_STORAGE_PREFIX + id, String(value));
  } catch {
    // Storage blocked: kept for this page view only.
  }
  for (const listener of listeners) listener();
}

/** For `useSyncExternalStore`. */
export function subscribeToRatio(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
