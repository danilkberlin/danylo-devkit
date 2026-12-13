/** Options of the tools, such as the indentation. They are saved in this browser only. */

export const SETTINGS_STORAGE_PREFIX = "dk:settings:";

export interface SettingsStore<T extends object> {
  defaults: T;
  /** The same object until the settings change, as `useSyncExternalStore` needs. */
  get: () => T;
  set: (change: Partial<T>) => void;
  /** Calls the listener when the settings change in this or another tab. */
  subscribe: (listener: () => void) => () => void;
}

/** Checks a stored value: it may be old, or edited by hand. */
type Validators<T> = { [K in keyof T]: (value: unknown) => boolean };

/**
 * Saved settings of one tool. Never put the user's input in here: see `tool-input.ts`.
 * Missing and invalid values fall back to the defaults, one by one.
 */
export function createToolSettings<T extends object>(
  toolId: string,
  defaults: T,
  validators: Validators<T>,
): SettingsStore<T> {
  const storageKey = SETTINGS_STORAGE_PREFIX + toolId;
  const listeners = new Set<() => void>();
  // When storage is blocked, the settings still hold for this page view.
  let unsaved = defaults;
  let cached: { stored: string | null; settings: T } = { stored: null, settings: defaults };

  const parse = (stored: string | null): T => {
    if (stored === null) return defaults;
    try {
      const values = Object(JSON.parse(stored)) as Record<keyof T, unknown>;
      const valid = (Object.keys(defaults) as (keyof T)[])
        .filter((name) => validators[name](values[name]))
        .map((name) => [name, values[name]]);
      return { ...defaults, ...(Object.fromEntries(valid) as Partial<T>) };
    } catch {
      return defaults;
    }
  };
  const get = () => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored !== cached.stored) cached = { stored, settings: parse(stored) };
      return cached.settings;
    } catch {
      return unsaved;
    }
  };
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    // `key` is null when all storage is cleared.
    if (event.key === storageKey || event.key === null) notify();
  };

  return {
    defaults,
    get,
    set: (change) => {
      unsaved = { ...get(), ...change };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(unsaved));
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
