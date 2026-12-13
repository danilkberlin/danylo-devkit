/** Lists of tool ids kept in this browser only: favorites and recently used tools. */

export const FAVORITES_STORAGE_KEY = "dk:favorites";
export const RECENT_STORAGE_KEY = "dk:recent";
export const RECENT_LIMIT = 5;

export interface ToolList {
  /** Tool ids. The same array until the list changes, as `useSyncExternalStore` needs. */
  get: () => readonly string[];
  set: (ids: readonly string[]) => void;
  /** Calls the listener when the list changes in this or another tab. */
  subscribe: (listener: () => void) => () => void;
}

const EMPTY: readonly string[] = [];

function parse(stored: string | null): readonly string[] {
  if (stored === null) return EMPTY;
  try {
    const value: unknown = JSON.parse(stored);
    if (!Array.isArray(value)) return EMPTY;
    return [...new Set(value.filter((id) => typeof id === "string"))];
  } catch {
    return EMPTY;
  }
}

export function createToolList(storageKey: string): ToolList {
  const listeners = new Set<() => void>();
  // When storage is blocked, the list still holds for this page view.
  let unsaved = EMPTY;
  let cached: { stored: string | null; ids: readonly string[] } = { stored: null, ids: EMPTY };

  const notify = () => {
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    // `key` is null when all storage is cleared.
    if (event.key === storageKey || event.key === null) notify();
  };

  return {
    get: () => {
      try {
        const stored = window.localStorage.getItem(storageKey);
        if (stored !== cached.stored) cached = { stored, ids: parse(stored) };
        return cached.ids;
      } catch {
        return unsaved;
      }
    },
    set: (ids) => {
      unsaved = ids;
      try {
        if (ids.length === 0) window.localStorage.removeItem(storageKey);
        else window.localStorage.setItem(storageKey, JSON.stringify(ids));
      } catch {
        // Storage blocked: kept for this page view only.
      }
      notify();
    },
    subscribe: (listener) => {
      if (listeners.size === 0) window.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", onStorage);
      };
    },
  };
}

/** In the order they were added. */
export const favorites = createToolList(FAVORITES_STORAGE_KEY);

/** Last used first. */
export const recent = createToolList(RECENT_STORAGE_KEY);

export function toggleFavorite(id: string): void {
  const ids = favorites.get();
  favorites.set(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]);
}

export function addRecent(id: string): void {
  recent.set([id, ...recent.get().filter((other) => other !== id)].slice(0, RECENT_LIMIT));
}
