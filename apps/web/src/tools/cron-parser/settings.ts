import { CRON_DIALECTS, type CronDialect } from "@devkit/tools-devops";

import { isTimeZone, LOCAL_TIME } from "@/lib/time-zone";
import { createToolSettings } from "@/lib/tool-settings";

/** How many of the next runs are listed. */
export const RUN_COUNTS = [5, 10] as const;

export interface Settings {
  dialect: CronDialect;
  /** `local`, or an IANA name such as `Europe/Berlin`. */
  timeZone: string;
  count: (typeof RUN_COUNTS)[number];
}

export const settingsStore = createToolSettings<Settings>(
  "cron-parser",
  { dialect: "unix", timeZone: LOCAL_TIME, count: 5 },
  {
    dialect: (value) => CRON_DIALECTS.some((dialect) => dialect === value),
    timeZone: isTimeZone,
    count: (value) => RUN_COUNTS.some((count) => count === value),
  },
);
