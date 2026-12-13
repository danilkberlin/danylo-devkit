/** Actions in the command palette. Pages and tools add theirs with `useCommand`. */

export interface Command {
  /** Unique among the commands on a page, e.g. `json-formatter.minify`. */
  id: string;
  label: string;
  /** Extra search terms that are not shown. */
  keywords?: readonly string[];
  run: () => void;
}

let active: readonly Command[] = [];
const listeners = new Set<() => void>();

function update(next: readonly Command[]): void {
  active = next;
  for (const listener of listeners) listener();
}

/** Lists a command until the returned function is called. */
export function registerCommand(command: Command): () => void {
  update([...active, command]);
  return () => {
    update(active.filter((other) => other !== command));
  };
}

export const getCommands = (): readonly Command[] => active;

/** For `useSyncExternalStore`. */
export function subscribeToCommands(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
