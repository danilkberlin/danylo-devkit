import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  formats: boolean;
  tuples: boolean;
  additionalProperties: boolean;
  enums: boolean;
  minSamples: number;
  maxDistinct: number;
}

/** Choices for how many texts an enum needs, and how many different values it can have. */
export const MIN_SAMPLES = [3, 5, 10, 25] as const;
export const MAX_DISTINCT = [3, 5, 10, 25] as const;

const isBoolean = (value: unknown) => typeof value === "boolean";

/** The title is not saved: it can say something about the user's data. */
export const settingsStore = createToolSettings<Settings>(
  "json-schema",
  {
    formats: true,
    tuples: true,
    additionalProperties: true,
    enums: true,
    minSamples: 5,
    maxDistinct: 5,
  },
  {
    formats: isBoolean,
    tuples: isBoolean,
    additionalProperties: isBoolean,
    enums: isBoolean,
    minSamples: (value) => MIN_SAMPLES.some((count) => count === value),
    maxDistinct: (value) => MAX_DISTINCT.some((count) => count === value),
  },
);
