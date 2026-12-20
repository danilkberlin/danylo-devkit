import { REGEX_FLAGS } from "@devkit/tools-utils";

import { createToolSettings } from "@/lib/tool-settings";

export const MODES = ["match", "replace", "split"] as const;
export type Mode = (typeof MODES)[number];

/** The flags to choose from. `d` changes nothing here: the positions of groups are always shown. */
export const FLAGS = REGEX_FLAGS.filter((flag) => flag !== "d");

export interface Settings {
  /** Some of `FLAGS`, in their order. */
  flags: string;
  mode: Mode;
}

export const settingsStore = createToolSettings<Settings>(
  "regex-tester",
  { flags: "g", mode: "match" },
  {
    flags: (value) =>
      typeof value === "string" &&
      [...value].every(
        (flag, i) => FLAGS.some((known) => known === flag) && value.indexOf(flag) === i,
      ),
    mode: (value) => MODES.some((mode) => mode === value),
  },
);

/** Turns a flag on or off, and keeps the flags in their usual order. */
export function toggleFlag(flags: string, flag: string): string {
  const next = new Set(flags);
  if (next.has(flag)) next.delete(flag);
  else next.add(flag);
  // “u” and “v” can't be used together: the newer choice wins.
  if (flag === "u" && next.has("u")) next.delete("v");
  if (flag === "v" && next.has("v")) next.delete("u");
  return FLAGS.filter((known) => next.has(known)).join("");
}
