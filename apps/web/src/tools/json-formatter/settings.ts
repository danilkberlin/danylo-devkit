import type { Indent } from "@devkit/tools-json";

export interface Settings {
  indent: Indent;
  sortKeys: boolean;
}

export const STORAGE_KEY = "dk:settings:json-formatter";
export const DEFAULTS: Settings = { indent: 2, sortKeys: false };
export const INDENTS = [2, 4, "tab"] as const satisfies readonly Indent[];

/** The saved settings. Missing or broken values fall back to the defaults. */
export function loadSettings(): Settings {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const { indent, sortKeys } = Object(stored) as Record<keyof Settings, unknown>;
    return {
      indent: INDENTS.find((value) => value === indent) ?? DEFAULTS.indent,
      sortKeys: typeof sortKeys === "boolean" ? sortKeys : DEFAULTS.sortKeys,
    };
  } catch {
    return DEFAULTS;
  }
}

/** Saves the settings, never the JSON. */
export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: kept for this page view only.
  }
}
