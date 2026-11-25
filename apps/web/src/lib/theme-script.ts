import { THEME_STORAGE_KEY } from "./theme";

/**
 * Inlined in <head> (see `app/layout.tsx`) so the `dark` class is set before the
 * first paint: no flash of the wrong theme on reload. Same logic as
 * `getTheme()` + `resolveTheme()` in `theme.ts`, written as plain ES5 with no imports.
 */
export const themeScript = `(function () {
  var theme;
  try {
    theme = localStorage.getItem("${THEME_STORAGE_KEY}");
  } catch (error) {}
  var dark =
    theme === "dark" ||
    (theme !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
})();`;

/**
 * CSP source for the script above, for `script-src` in `public/_headers`
 * (e.g. `script-src 'self' 'sha256-…'`). `theme-script.test.ts` fails when the
 * script changes and this hash is stale.
 */
export const THEME_SCRIPT_CSP_HASH = "sha256-pisWNt6Ud2WrMTtiU244oHAd2qAeT6J04iTX9a0N+ag=";
