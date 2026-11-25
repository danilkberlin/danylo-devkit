/**
 * Light / dark / system theme. The preference lives in localStorage; the resolved
 * theme is the `dark` class on <html>, which `tokens.css` switches on.
 *
 * First paint is handled by the inline script in `theme-script.ts`, which repeats
 * the read-and-resolve logic below without imports. Keep the two in sync.
 */

export const THEME_STORAGE_KEY = "dk:theme";
export const THEMES = ["light", "dark", "system"] as const;

export type Theme = (typeof THEMES)[number];
export type ResolvedTheme = Exclude<Theme, "system">;

export const DEFAULT_THEME: Theme = "system";

const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

// When storage is blocked (some privacy modes), the choice still holds for this page view.
let unsavedTheme: Theme = DEFAULT_THEME;

export function getTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return unsavedTheme;
  }
}

export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme !== "system") return theme;
  return window.matchMedia(DARK_SCHEME_QUERY).matches ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", resolveTheme(theme) === "dark");
}

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Saves and applies a theme. `system` removes the saved value (the default). */
export function setTheme(theme: Theme): void {
  unsavedTheme = theme;
  try {
    if (theme === DEFAULT_THEME) window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: applied for this page view only.
  }
  applyTheme(theme);
  notify();
}

/** For `useSyncExternalStore`: called when the theme changes in this or another tab. */
export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Keeps <html> in sync with OS theme changes (while on `system`) and with changes
 * made in other tabs. Returns a cleanup function.
 */
export function watchTheme(): () => void {
  const media = window.matchMedia(DARK_SCHEME_QUERY);

  const onSystemChange = () => {
    if (getTheme() === "system") applyTheme("system");
  };
  const onStorage = (event: StorageEvent) => {
    // `key` is null when another tab clears all storage.
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    applyTheme(getTheme());
    notify();
  };

  media.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  return () => {
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}
