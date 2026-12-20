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
generateCode(request, "fetch"); // also "python" (requests) and "php" (Guzzle 7)
CODE_TARGETS; // all languages
```

- The code keeps the method, the URL with its query, the headers, the body and the credentials of `-u`.
- A JSON body becomes a value of the language (`JSON.stringify(…)`, `json=` and `'json' =>`) when that doesn't change it. Bodies with numbers of 16 digits or more stay text: a double would round them.
- Headers with the same name are joined, cookies with `; `. The `Content-Type` of a multipart body is left out: the libraries add it with their boundary.
- Files of `-d @file` and `-F name=@file` are read when the code runs: with `readFile` and `openAsBlob` from Node, `open()` in Python and `Utils::tryFopen` in PHP.
- `-k` turns off the certificate check where the library can (`verify=False`, `'verify' => false`); `fetch` gets a comment. The libraries follow redirects as if `-L` were there.
- Tests check the syntax of the code with Node, `python3 -m py_compile` and `php -l`. They are skipped where Python or PHP is missing, except with `REQUIRE_COMPILERS=1`, as in CI.
