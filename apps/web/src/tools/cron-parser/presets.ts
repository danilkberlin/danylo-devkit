import type { CronDialect } from "@devkit/tools-devops";

/** Common schedules in both dialects. The names are keys of the messages. */
export const PRESETS = {
  everyMinute: { unix: "* * * * *", quartz: "0 * * * * ?" },
  everyFiveMinutes: { unix: "*/5 * * * *", quartz: "0 */5 * * * ?" },
  hourly: { unix: "0 * * * *", quartz: "0 0 * * * ?" },
  daily: { unix: "0 0 * * *", quartz: "0 0 0 * * ?" },
  weekdays: { unix: "0 9 * * 1-5", quartz: "0 0 9 ? * MON-FRI" },
  officeHours: { unix: "*/15 9-17 * * 1-5", quartz: "0 */15 9-17 ? * MON-FRI" },
  weekly: { unix: "0 0 * * 0", quartz: "0 0 0 ? * SUN" },
  monthly: { unix: "0 0 1 * *", quartz: "0 0 0 1 * ?" },
  yearly: { unix: "0 0 1 1 *", quartz: "0 0 0 1 1 ?" },
} as const satisfies Record<string, Record<CronDialect, string>>;

export type PresetName = keyof typeof PRESETS;

export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];

/** The preset that an expression is, if it is one. */
export function findPreset(text: string, dialect: CronDialect): PresetName | undefined {
  const expression = text.trim().split(/\s+/).join(" ");
  return PRESET_NAMES.find((name) => PRESETS[name][dialect] === expression);
}
