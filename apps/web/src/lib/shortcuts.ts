/** Keyboard shortcuts that are active on the page; `ShortcutsDialog` lists them. */

export interface Shortcut {
  /** `KeyboardEvent.key`, e.g. `Enter` or `?`. */
  key: string;
  /** Ctrl, or Cmd on a Mac. */
  mod?: boolean;
  description: string;
}

let active: readonly Shortcut[] = [];
const listeners = new Set<() => void>();

function update(next: readonly Shortcut[]): void {
  active = next;
  for (const listener of listeners) listener();
}

/** Lists a shortcut until the returned function is called. */
export function registerShortcut(shortcut: Shortcut): () => void {
  update([...active, shortcut]);
  return () => {
    update(active.filter((other) => other !== shortcut));
  };
}

export const getShortcuts = (): readonly Shortcut[] => active;

/** For `useSyncExternalStore`. */
export function subscribeToShortcuts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the event would type text: single-key shortcuts must not fire then. */
function isTyping(event: KeyboardEvent): boolean {
  const target = event.target;
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select, [contenteditable=true]"))
  );
}

export function matchesShortcut(event: KeyboardEvent, { key, mod = false }: Shortcut): boolean {
  if (event.key !== key || event.altKey || event.isComposing) return false;
  if (mod) return event.ctrlKey || event.metaKey;
  return !event.ctrlKey && !event.metaKey && !isTyping(event);
}

export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.userAgent);
}

/** Key names to show, e.g. `["Ctrl", "Enter"]`. */
export function shortcutKeys({ key, mod }: Shortcut, mac: boolean): string[] {
  const name = key.length === 1 ? key.toUpperCase() : key;
  return mod ? [mac ? "⌘" : "Ctrl", name] : [name];
}
