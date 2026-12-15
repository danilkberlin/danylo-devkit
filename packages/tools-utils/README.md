# @devkit/tools-utils

Logic of the encoding, time and regex tools. Pure TypeScript that uses only web standards, so it runs in browsers, workers and Node. Functions that read user input return a `Result` from `@devkit/core`.

## Base64

```ts
encodeBase64(bytes); // "-" and "_" instead of "+" and "/" with the style "url"
toDataUrl(bytes, "image/png"); // data:image/png;base64,…
const result = decodeBase64("data:text/plain;base64,SGk="); // bytes and MIME type
decodeUtf8(bytes); // the text, or null when it isn't text
detectFileType(bytes); // { mimeType: "image/png", extension: "png" }
```

- Encoding works on bytes. Use `TextEncoder` for text, so that every character survives: `btoa` alone fails on emoji and Cyrillic.
- `decodeBase64` reads both alphabets, with or without padding, line breaks and the front part of a data URL. Errors have a position and a stable `code`, e.g. `invalid-character`, `incomplete`, `wrong-padding`.
- `detectFileType` looks at the first bytes. It knows common images, PDF, ZIP and gzip.

## URLs

```ts
encodeUrl("a b&c", "component"); // a%20b%26c
decodeUrl("a+b%26c", "form"); // a b&c
const result = parseUrl("example.com/search?q=a+b#top"); // host, path, params, fragment, …
replaceQuery(url, [{ name: "q", value: "new" }]);
```

- Modes: `component` (`encodeURIComponent`), `uri` (`encodeURI`) and `form` (`application/x-www-form-urlencoded`, where a space is `+`).
- Malformed escapes are errors with a position when decoding, and warnings when parsing: `bad-escape` for `%` without two hex digits, `not-utf8` for bytes that are no character.
- `parseUrl` also reads relative URLs and URLs without `https://`.
- `replaceQuery` changes only the query. Parameters that come from `parseUrl` keep their spelling (`raw`), so editing one doesn't rewrite the others.

## Regular expressions

```ts
const request = { pattern: "(?<year>\\d{4})-(\\d\\d)", flags: "g", text: "2026-12" };
matchRegex(request); // groups: ["year", null], matches: [{ start, end, groups }], total: 1
replaceRegex({ ...request, replacement: "$2/$<year>" }); // the matches, and output: "12/2026"
splitRegex({ pattern: ", ?", flags: "", text: "a, b" }); // the matches, and the parts
```

A pattern such as `(a+)+$` can run for years, so never run one from a user on the page. `regexTasks` has the three functions for a worker, and the runner stops them:

```ts
exposeTasks(regexTasks); // in worker.ts

const runner = new TaskRunner<typeof regexTasks>(createWorker);
const result = await runner.run("match", request, { timeoutMs: REGEX_TIMEOUT_MS });
if (!result.ok && result.error.code === WORKER_ERRORS.timeout) {
  explainTimeout(request, REGEX_TIMEOUT_MS); // points at “(a+)+” and says why it is slow
}
```

- Positions are UTF-16 code units, like those of strings and the editor. Without the flag `u` or `v`, a match can end in the middle of an emoji: that gives the warning `half-character`.
- Only the first 10,000 matches and parts are returned (`limit`), but all are counted.
- Mistakes in a pattern have a position if they are common, such as a missing `)`. For all others, the message is that of the browser.
- `replaceRegex` warns with `unknown-group` about references such as `$3` that mean nothing.
- `splitRegex` does what JavaScript does: the flags `g` and `y` make no difference, and groups are parts too.
- Safari stops such a pattern itself after about half a second, and says that there is no match. Code can't tell this from a real answer.

## Time

```ts
const result = parseTime("1700000000123", { timeZone: "Europe/Berlin" }); // ns and format
toIso(ns, "Europe/Berlin"); // 2023-11-14T23:13:20.123+01:00
toRfc2822(ns, "UTC"); // Tue, 14 Nov 2023 22:13:20 +0000
toUnix(ns, "ms"); // 1700000000123
fromWallTime({ year: 2026, month: 3, day: 29, hour: 2, minute: 30, second: 0 }, "Europe/Berlin");
```

- Times are nanoseconds since 1970 as `bigint`, so nothing is rounded.
- `parseTime` reads Unix time in four units, ISO 8601, RFC 3339 and RFC 2822. `detectUnit` goes by the number of digits: up to 11 are seconds, up to 14 milliseconds, up to 17 microseconds.
- Dates without an offset are read in the given time zone, with a note. When the clocks change, `fromWallTime` behaves like `Temporal` with `compatible`: it moves a skipped time forward and takes the first of two. Both give a warning: `skipped-time` and `repeated-time`.
- Time zones come from `Intl`, so there is no database to ship or update.
