# @devkit/tools-http

Logic of the HTTP tools. Pure TypeScript that uses only web standards, so it runs in browsers, workers and Node. Functions that read user input return a `Result` from `@devkit/core`.

## cURL commands

```ts
const result = parseCurl(
  `curl 'https://api.example.com/items' -H 'accept: application/json' --data-raw '{"a":1}'`,
);
// method: "POST", url, headers, body: { type: "text", text: '{"a":1}' }, auth, flags
splitCommand(`curl -H 'a: b'`); // the words, as a shell splits them
```

- `splitCommand` reads Bash (`'…'`, `"…"`, `$'…'`, `\`, line continuations, comments) and the Windows `cmd` form of “Copy as cURL (cmd)” (`^` and `"…"`). Variables stay as text, with the warning `shell-variable`. A pipe, `;` or redirect ends the command, with the warning `rest-ignored`.
- `parseCurl` reads `-X`, `-H`, `-d`, `--data-raw`, `--data-binary`, `--data-urlencode`, `--json`, `-u`, `-F`, `--form-string`, `-G`, `-b`, `-A`, `-e`, `-r`, `--oauth2-bearer`, `-k`, `-L`, `-I`, `--url` and `--compressed`, also in groups such as `-sSL` and with attached values such as `-XPOST`.
- The request has the headers that curl adds for a body, such as `Content-Type: application/x-www-form-urlencoded` for `-d`, so code that sends it does the same as curl.
- No option is dropped silently. Options that only change curl's output, such as `-s` or `--http2`, give the note `ignored-option`; options that change the request but can't be converted, such as `--max-time` or `--proxy`, the warning `unsupported-option`; unknown ones `unknown-option`. Each warning has the position of the option.
- Errors: `empty`, `not-curl`, `unclosed-quote`, `missing-value`, `no-url`, `conflicting-body` (`-F` with `-d`) and `too-long`.

## Response headers

```ts
const result = parseHeaders("HTTP/2 200\ncontent-type: text/html\ncache-control: max-age=600");
// status: { version: "HTTP/2", code: 200, reason: "" }, headers: [{ name, value, line }]
groupHeaders(result.value.headers); // the lines of each header together, with `info`
findHeaderInfo("Strict-Transport-Security"); // category, description, link to MDN
```

- `parseHeaders` reads headers from the browser, `curl -i` and `curl -v` (only the lines with `< `), with or without the status line. Of several responses, such as redirects, it reads the last one (`several-responses`). An empty line after the headers ends them.
- Folded lines are joined with a space (`folded-line`). Repeated headers are kept in order; a header that must be there once, such as `Content-Type`, gives `repeated-header`. Lines that are no header give `invalid-line`, and a space before the colon `space-before-colon`. Warnings have the line.
- The knowledge base knows 60 headers in the categories `caching`, `cors`, `security`, `content`, `cookies`, `connection` and `info`. Each has a description, a link and how it may be repeated: `list` (lines are joined with commas), `each` (such as `Set-Cookie`) or `once`.
