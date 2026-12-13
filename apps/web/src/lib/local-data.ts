/** Everything the site saves in this browser starts with this. */
const PREFIX = "dk:";

/** Tells this tab what other tabs hear by themselves: saved values changed. */
function announce(): void {
  window.dispatchEvent(new StorageEvent("storage", { key: null }));
}

/** Deletes everything the site saved in this browser. Returns a function that restores it. */
export function clearLocalData(): () => void {
  const saved: [key: string, value: string][] = [];
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      saved.push([key, window.localStorage.getItem(key) ?? ""]);
      window.localStorage.removeItem(key);
    }
  } catch {
    // Storage blocked: nothing was saved.
  }
  announce();

  return () => {
    for (const [key, value] of saved) window.localStorage.setItem(key, value);
    announce();
  };
}
