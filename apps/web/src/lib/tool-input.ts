/**
 * The user's input of a tool. It is saved only while "Remember input" is on for that tool,
 * and the saved value is also what says that it is on: without it, there is nothing to find.
 */

export const INPUT_STORAGE_PREFIX = "dk:input:";

/** Longer inputs aren't saved: browsers give a site about 5 million characters in total. */
export const MAX_SAVED_INPUT = 1_000_000;

/** The saved input; `null` when it isn't remembered. */
export function getSavedInput(toolId: string): string | null {
  try {
    return window.localStorage.getItem(INPUT_STORAGE_PREFIX + toolId);
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Saves the input, or nothing when it is too long. Returns false when storage is blocked. */
function save(toolId: string, input: string): boolean {
  const key = INPUT_STORAGE_PREFIX + toolId;
  try {
    // An older input must not come back in place of one that doesn't fit.
    window.localStorage.setItem(key, "");
    if (input.length <= MAX_SAVED_INPUT) window.localStorage.setItem(key, input);
  } catch {
    // Blocked, or full.
  }
  return getSavedInput(toolId) !== null;
}

/** Keeps the saved input up to date. Does nothing unless the user turned it on. */
export function updateSavedInput(toolId: string, input: string): void {
  if (getSavedInput(toolId) !== null) save(toolId, input);
}

/** Turns "Remember input" on. Returns false when the browser doesn't allow it. */
export function rememberInput(toolId: string, input: string): boolean {
  const saved = save(toolId, input);
  notify();
  return saved;
}

/** Turns "Remember input" off and deletes the saved input. */
export function forgetInput(toolId: string): void {
  try {
    window.localStorage.removeItem(INPUT_STORAGE_PREFIX + toolId);
  } catch {
    // Storage blocked: nothing was saved.
  }
  notify();
}

/** For `useSyncExternalStore`. Also fires on changes in other tabs. */
export function subscribeToSavedInput(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
