/** Finds dates, names their parts and writes them the other way round. */
export const SAMPLE = {
  pattern: "(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})",
  flags: "g",
  replacement: "$<day>.$<month>.$<year>",
  text: `Release 1.0 shipped on 2026-03-14 and 1.1 on 2026-07-02.
The next one is planned for 2027-01-15, but nothing is fixed yet.
Not a date: 2026-1-5 or 20260105.
`,
};
