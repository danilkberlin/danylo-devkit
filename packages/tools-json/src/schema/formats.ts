export type StringFormat = "date-time" | "email" | "uuid" | "uri";

/** Longer strings are never recognized, so that checking them stays fast. */
const MAX_FORMAT_LENGTH = 2048;

const DATE_TIME =
  /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const EMAIL =
  /^[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@(?:[a-z\d]+(?:-+[a-z\d]+)*\.)+[a-z\d]+(?:-+[a-z\d]+)*$/i;
/** With a host: `note:text` is a URI too, but hardly ever meant as one. */
const URI =
  /^[a-z][a-z\d+.-]*:\/\/[a-z\d-]+(?:\.[a-z\d-]+)*(?::\d{1,5})?(?:\/(?:[\w.~!$&'()*+,;=:@/-]|%[\da-f]{2})*)?(?:\?(?:[\w.~!$&'()*+,;=:@/?-]|%[\da-f]{2})*)?(?:#(?:[\w.~!$&'()*+,;=:@/?-]|%[\da-f]{2})*)?$/i;

/** Each check accepts less than the standard, so that every validator agrees. */
const CHECKS: readonly [StringFormat, (text: string) => boolean][] = [
  ["date-time", isDateTime],
  ["uuid", (text) => UUID.test(text)],
  ["email", (text) => EMAIL.test(text)],
  ["uri", (text) => URI.test(text)],
];

/** The format that all strings have, if there is one. */
export function detectFormat(strings: readonly string[]): StringFormat | undefined {
  const [first] = strings;
  if (first === undefined) return undefined;
  const fits = (check: (text: string) => boolean) => (text: string) =>
    text.length <= MAX_FORMAT_LENGTH && check(text);
  return CHECKS.find(([, check]) => strings.every(fits(check)))?.[0];
}

/** A date and time with a time zone, as in RFC 3339. The day has to exist. */
function isDateTime(text: string): boolean {
  const match = DATE_TIME.exec(text);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  // Day 0 of the next month is the last one of this month.
  return (day ?? 0) <= new Date(Date.UTC(year ?? 0, month ?? 0, 0)).getUTCDate();
}
