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

## Code from a request

```ts
generateCode(request, "fetch"); // also "python" (requests), "php" (Guzzle 7), "go" (net/http) and "java" (HttpClient, Java 11+)
CODE_TARGETS; // all languages
```

- The code keeps the method, the URL with its query, the headers, the body and the credentials of `-u`.
- A JSON body becomes a value of the language (`JSON.stringify(…)`, `json=` and `'json' =>`) when that doesn't change it. Bodies with numbers of 16 digits or more stay text: a double would round them.
- Headers with the same name are joined, cookies with `; `. The `Content-Type` of a multipart body is left out: the libraries add it with their boundary.
- Files of `-d @file` and `-F name=@file` are read when the code runs: with `readFile` and `openAsBlob` from Node, `open()` in Python and `Utils::tryFopen` in PHP.
- `-k` turns off the certificate check where the library can (`verify=False`, `'verify' => false`); `fetch` gets a comment. The libraries follow redirects as if `-L` were there.
- Go and Java leave out headers that their clients set themselves, such as `Connection` and `Content-Length`, with a comment; Go sets `Host` as `req.Host`. Java has no multipart support, so the code builds the body with two small helper methods. Java's `HttpClient` can't skip the certificate check or decompress responses: `-k` and `--compressed` become comments.
- Strings are written so that each language reads them back unchanged: control characters are escaped, and halves of emoji become `\uXXXX` in Java and U+FFFD in Go, whose source must be UTF-8.
- Tests check the code with Node, `python3 -m py_compile`, `php -l`, `go vet` with `gofmt -l`, and `javac --release 11`. They are skipped where a program is missing, except with `REQUIRE_COMPILERS=1`, as in CI.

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

## Header analysis

```ts
const { checks, score, grade } = analyzeHeaders(parsed); // parsed from parseHeaders
// checks: [{ id: "hsts", area: "security", status: "pass", title, detail, header, line, penalty }]
```

- Security: `hsts`, `csp` and its weaknesses (`csp-scripts`, `csp-unsafe-inline`, `csp-unsafe-eval`, `csp-wildcard`, `csp-object-src`, `csp-base-uri`), `content-type-options`, `framing` (X-Frame-Options or CSP frame-ancestors), `referrer-policy`, `permissions-policy`, `xss-protection`, `server-version`, `powered-by` and `cookie` for each Set-Cookie.
- CORS: `cors`, `cors-origin` (several origins, `null`, `*` with credentials), `cors-vary`, `cors-credentials`, `cors-wildcard`.
- Caching: `cache-policy` says in words who may store the response and for how long; `cache-syntax`, `cache-validator`, `cache-expires`, `cache-cookie`, `cache-vary` and `cache-pragma` point at problems.
- Each check is `pass`, `warn`, `fail` or `info`, with the header and its line. The score is 100 minus the penalties of security and CORS checks, with the grades A (90+), B (75+), C (60+), D (40+) and F. It is indicative: it shows what to look at, and is not a security audit. Show it with that disclaimer.
