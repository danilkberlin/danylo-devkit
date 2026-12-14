import { describe, expect, it } from "vitest";

import { type CronDialect, describeCron, parseCron } from "../index";

function text(expression: string, dialect: CronDialect) {
  const result = parseCron(expression, dialect);
  if (!result.ok) throw new Error(result.error.message);
  return describeCron(result.value);
}

describe("describeCron", () => {
  it.each([
    ["* * * * *", "Every minute"],
    ["*/5 * * * *", "Every 5 minutes"],
    ["*/40 * * * *", "At minutes 0 and 40 of every hour"],
    ["5/15 * * * *", "Every 15 minutes from minute 5 of every hour"],
    ["10-40/10 * * * *", "Every 10 minutes from minute 10 to 40 of every hour"],
    ["0 * * * *", "At minute 0 of every hour"],
    ["0-10 * * * *", "Every minute from minute 0 to 10 of every hour"],
    ["1,2,10-13 * * * *", "At minutes 1, 2 and 10 to 13 of every hour"],
    ["0 9 * * *", "At 09:00"],
    ["0,30 9,17 * * *", "At 09:00, 09:30, 17:00 and 17:30"],
    ["0 */6 * * *", "At 00:00, 06:00, 12:00 and 18:00"],
    ["0 */2 * * *", "At minute 0 of every 2nd hour"],
    ["0 9-20/2 * * *", "At minute 0 of every 2nd hour from 09:00 to 20:59"],
    ["0 1/3 * * *", "At minute 0 of every 3rd hour from 01:00"],
    ["*/10 */2 * * *", "Every 10 minutes, in every 2nd hour"],
    ["*/15 9-17 * * 1-5", "Every 15 minutes, between 09:00 and 17:59, Monday to Friday"],
    ["* 9 * * *", "Every minute, between 09:00 and 09:59"],
    ["30 9-17 * * *", "At minute 30 of every hour, between 09:00 and 17:59"],
    ["* 8,12 * * *", "Every minute, in the hours 8 and 12"],
    ["5 1,4,8,11,20 * * *", "At minute 5 of the hours 1, 4, 8, 11 and 20"],
    ["0 0 1 * *", "At 00:00, on day 1 of the month"],
    ["0 0 1,15 * *", "At 00:00, on days 1 and 15 of the month"],
    ["0 0 1-7 * *", "At 00:00, on days 1 to 7 of the month"],
    ["0 0 */10 * *", "At 00:00, on days 1, 11, 21 and 31 of the month"],
    ["0 0 */2 * *", "At 00:00, on every 2nd day of the month from day 1"],
    ["0 0 3-20/3 * *", "At 00:00, on every 3rd day of the month from day 3 to 20"],
    ["0 0 13 * 5", "At 00:00, on day 13 of the month, or on Friday"],
    ["0 0 */2 * 1", "At 00:00, on every 2nd day of the month from day 1, but only on Monday"],
    ["0 0 1-31 * 1", "At 00:00"],
    ["0 0 * * 0,6", "At 00:00, on Saturday and Sunday"],
    ["0 0 * * FRI-SUN", "At 00:00, Friday to Sunday"],
    ["0 0 * 6-8 *", "At 00:00, from June to August"],
    ["0 0 1 */3 *", "At 00:00, on day 1 of the month, in January, April, July and October"],
    ["*/10 * * * * *", "Every 10 seconds"],
    ["30 * * * * *", "At second 30 of every minute"],
    ["30 */5 * * * *", "At second 30, every 5 minutes"],
    ["15 30 9 * * *", "At 09:30:15"],
  ])("describes %s", (expression, expected) => {
    expect(text(expression, "unix")).toBe(expected);
  });

  it.each([
    ["0 0 12 ? * MON-FRI", "At 12:00, Monday to Friday"],
    ["0 0 12 ? * 2", "At 12:00, on Monday"],
    ["0 0 12 ? * FRI-MON", "At 12:00, Friday to Monday"],
    ["0 * 22-2 ? * *", "Every minute, between 22:00 and 02:59"],
    ["0 0 12 L * ?", "At 12:00, on the last day of the month"],
    ["0 0 12 L-3 * ?", "At 12:00, on the day 3 days before the last day of the month"],
    ["0 0 12 LW * ?", "At 12:00, on the last weekday (Monday to Friday) of the month"],
    [
      "0 0 12 15W * ?",
      "At 12:00, on the weekday (Monday to Friday) nearest to day 15 of the month",
    ],
    [
      "0 0 12 L-1W * ?",
      "At 12:00, on the weekday (Monday to Friday) nearest to 1 day before the last day of the month",
    ],
    ["0 0 12 1,L * ?", "At 12:00, on day 1 of the month and the last day of the month"],
    ["0 0 12 ? * 6L", "At 12:00, on the last Friday of the month"],
    ["0 0 12 ? * 6#3", "At 12:00, on the third Friday of the month"],
    ["0 0 12 1 11-2 ?", "At 12:00, on day 1 of the month, from November to February"],
    ["0 0 12 * * ? 2027", "At 12:00, in 2027"],
    ["0 0 12 * * ? 2027-2030", "At 12:00, from 2027 to 2030"],
    ["0 0 12 * * ? 2026/2", "At 12:00, in every 2nd year from 2026"],
  ])("describes %s for Quartz", (expression, expected) => {
    expect(text(expression, "quartz")).toBe(expected);
  });
});
