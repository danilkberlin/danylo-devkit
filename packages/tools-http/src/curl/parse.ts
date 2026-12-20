import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import type { FormPart, HttpHeader, HttpRequest, RequestBody } from "./model";
import { splitCommand, type Word } from "./tokenize";

/** Options that change the request. `true` if the option takes a value. */
const SUPPORTED: Record<string, boolean> = {
  request: true,
  header: true,
  data: true,
  "data-ascii": true,
  "data-raw": true,
  "data-binary": true,
  "data-urlencode": true,
  json: true,
  form: true,
  "form-string": true,
  user: true,
  cookie: true,
  "user-agent": true,
  referer: true,
  url: true,
  range: true,
  "oauth2-bearer": true,
  get: false,
  head: false,
  insecure: false,
  location: false,
  "location-trusted": false,
  compressed: false,
  globoff: false,
  basic: false,
};

/** Options that only change what curl prints or how it connects. The request stays the same. */
const IGNORED = new Set([
  "silent",
  "show-error",
  "verbose",
  "include",
  "fail",
  "fail-with-body",
  "no-buffer",
  "progress-bar",
  "no-progress-meter",
  "http1.0",
  "http1.1",
  "http2",
  "http2-prior-knowledge",
  "http3",
  "ipv4",
  "ipv6",
  "remote-name",
  "remote-header-name",
  "path-as-is",
  "no-keepalive",
  "styled-output",
  "no-styled-output",
]);

/** Options that the code doesn't convert. `true` if the option takes a value. */
const UNSUPPORTED: Record<string, boolean> = {
  output: true,
  "max-time": true,
  "connect-timeout": true,
  proxy: true,
  "proxy-user": true,
  "upload-file": true,
  "write-out": true,
  "cookie-jar": true,
  "dump-header": true,
  cert: true,
  key: true,
  cacert: true,
  capath: true,
  retry: true,
  "retry-delay": true,
  "retry-max-time": true,
  resolve: true,
  "connect-to": true,
  interface: true,
  "limit-rate": true,
  "max-redirs": true,
  config: true,
  "unix-socket": true,
  "aws-sigv4": true,
  trace: true,
  "trace-ascii": true,
  stderr: true,
  "speed-limit": true,
  "speed-time": true,
  "max-filesize": true,
  digest: false,
  ntlm: false,
  negotiate: false,
  anyauth: false,
  "proxy-insecure": false,
  "ssl-reqd": false,
  "tlsv1.2": false,
  "tlsv1.3": false,
  "junk-session-cookies": false,
  raw: false,
  "tcp-nodelay": false,
};

const SHORT: Record<string, string> = {
  X: "request",
  H: "header",
  d: "data",
  F: "form",
  u: "user",
  b: "cookie",
  A: "user-agent",
  e: "referer",
  r: "range",
  G: "get",
  I: "head",
  k: "insecure",
  L: "location",
  g: "globoff",
  s: "silent",
  S: "show-error",
  v: "verbose",
  i: "include",
  f: "fail",
  N: "no-buffer",
  "#": "progress-bar",
  "0": "http1.0",
  "4": "ipv4",
  "6": "ipv6",
  O: "remote-name",
  J: "remote-header-name",
  o: "output",
  m: "max-time",
  x: "proxy",
  U: "proxy-user",
  T: "upload-file",
  w: "write-out",
  c: "cookie-jar",
  D: "dump-header",
  E: "cert",
  K: "config",
  j: "junk-session-cookies",
};

const takesValue = (name: string) => SUPPORTED[name] ?? UNSUPPORTED[name] ?? false;

const FORM_TYPE = "application/x-www-form-urlencoded";

interface Option {
  name: string;
  /** How it was written, such as `-X` or `--request`. */
  written: string;
  value: string;
  start: number;
}

interface Data {
  text: string;
  /** For `@file`: the path. */
  file: string | null;
  start: number;
}

/** Reads a curl command, as browsers copy it, into a request. Options that it can't convert give warnings. */
export function parseCurl(command: string): Result<HttpRequest> {
  const split = splitCommand(command);
  if (!split.ok) return split;
  const words = split.value;
  const warnings: ToolError[] = [...split.warnings];
  const warn = (
    code: string,
    message: string,
    start: number,
    hint?: string,
    severity: ToolError["severity"] = "warning",
  ) => {
    warnings.push({
      code,
      message,
      ...(hint && { hint }),
      severity,
      ...positionAt(command, start),
    });
  };

  const [first, ...rest] = words;
  if (!first) {
    return {
      ok: false,
      error: { code: "empty", message: "Paste a curl command.", severity: "info" },
    };
  }
  if (!/^(?:.*[/\\])?curl(?:\.exe)?$/i.test(first.value)) {
    return err({
      code: "not-curl",
      message: `The command starts with “${first.value.slice(0, 40)}”, not with curl.`,
      hint: "Paste a command that starts with “curl”, for example from “Copy as cURL” in the browser's network tab.",
      ...positionAt(command, first.start),
    });
  }

  const read = readOptions(rest, command, warn);
  if (!read.ok) return read;
  const { options, urls } = read.value;
  return buildRequest(options, urls, command, warn, warnings);
}

type Warn = (
  code: string,
  message: string,
  start: number,
  hint?: string,
  severity?: ToolError["severity"],
) => void;

function readOptions(
  words: Word[],
  command: string,
  warn: Warn,
): Result<{ options: Option[]; urls: Word[] }> {
  const options: Option[] = [];
  const urls: Word[] = [];
  let onlyUrls = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i] as Word;
    const { value, start } = word;
    const next = () => {
      const following = words[++i];
      return following?.value;
    };

    if (onlyUrls || !value.startsWith("-") || value === "-") {
      urls.push(word);
      continue;
    }
    if (value === "--") {
      onlyUrls = true;
      continue;
    }

    if (value.startsWith("--")) {
      let name = value.slice(2);
      const negated =
        name.startsWith("no-") &&
        !(name in SUPPORTED) &&
        !IGNORED.has(name) &&
        !(name in UNSUPPORTED);
      if (negated) name = name.slice(3);
      if (!(name in SUPPORTED) && !IGNORED.has(name) && !(name in UNSUPPORTED)) {
        warn(
          "unknown-option",
          `curl has no option “${value}” that this tool knows. It is left out.`,
          start,
          "If it takes a value, the value may be read as a URL.",
        );
        continue;
      }
      let optionValue = "";
      if (!negated && takesValue(name)) {
        const following = next();
        if (following === undefined) return missingValue(value, command, start);
        optionValue = following;
      }
      options.push({
        name: negated ? `no-${name}` : name,
        written: value,
        value: optionValue,
        start,
      });
      continue;
    }

    // A group of short options, such as `-sSL`, or one with its value, such as `-XPOST`.
    for (let at = 1; at < value.length; at++) {
      const letter = value[at] as string;
      const name = SHORT[letter];
      if (name === undefined) {
        warn(
          "unknown-option",
          `curl has no option “-${letter}” that this tool knows. It is left out.`,
          start,
          "If it takes a value, the value may be read as a URL.",
        );
        continue;
      }
      if (!takesValue(name)) {
        options.push({ name, written: `-${letter}`, value: "", start });
        continue;
      }
      let optionValue = value.slice(at + 1);
      if (optionValue === "") {
        const following = next();
        if (following === undefined) return missingValue(`-${letter}`, command, start);
        optionValue = following;
      }
      options.push({ name, written: `-${letter}`, value: optionValue, start });
      break;
    }
  }
  return ok({ options, urls });
}

const missingValue = (written: string, command: string, start: number) =>
  err({
    code: "missing-value",
    message: `“${written}” needs a value after it.`,
    hint: "The command may have been cut off when it was copied.",
    ...positionAt(command, start),
  });

function buildRequest(
  options: Option[],
  urls: Word[],
  command: string,
  warn: Warn,
  warnings: ToolError[],
): Result<HttpRequest> {
  let method: string | null = null;
  let head = false;
  let get = false;
  let globoff = false;
  const flags = { followRedirects: false, insecure: false, compressed: false };
  let auth: HttpRequest["auth"] = null;
  const headers: HttpHeader[] = [];
  const removed = new Set<string>();
  const data: Data[] = [];
  const parts: FormPart[] = [];
  let isJson = false;
  const allUrls = [...urls];

  const setHeader = (name: string, value: string) => {
    headers.push({ name, value });
  };

  for (const option of options) {
    const { name, value, start, written } = option;
    if (IGNORED.has(name)) {
      warn(
        "ignored-option",
        `“${written}” only changes what curl shows or how it connects. The request is the same without it.`,
        start,
        undefined,
        "info",
      );
      continue;
    }
    if (name in UNSUPPORTED || name.startsWith("no-")) {
      warn(
        "unsupported-option",
        `“${written}” is not converted. The code works without it, but may behave differently.`,
        start,
        "Add it by hand in the code, if you need it.",
      );
      continue;
    }
    switch (name) {
      case "request":
        method = value.toUpperCase();
        break;
      case "header": {
        if (value.startsWith("@")) {
          warn(
            "header-file",
            `“${written} ${value}” reads headers from a file. It is left out.`,
            start,
            "Add the headers with one “-H” each.",
          );
          break;
        }
        const colon = value.indexOf(":");
        if (colon === -1) {
          // `-H "Name;"` sends the header without a value.
          if (value.endsWith(";")) setHeader(value.slice(0, -1).trim(), "");
          else
            warn(
              "invalid-header",
              `“${value}” is not a header: it has no “:”.`,
              start,
              "Write headers as “Name: value”.",
            );
          break;
        }
        const headerName = value.slice(0, colon).trim();
        const headerValue = value.slice(colon + 1).trim();
        // `-H "Name:"` removes a header that curl would add.
        if (headerValue === "") removed.add(headerName.toLowerCase());
        else setHeader(headerName, headerValue);
        break;
      }
      case "data":
      case "data-ascii":
      case "data-binary":
        data.push(
          value.startsWith("@")
            ? { text: value, file: value.slice(1), start }
            : { text: value, file: null, start },
        );
        break;
      case "json":
        isJson = true;
        data.push(
          value.startsWith("@")
            ? { text: value, file: value.slice(1), start }
            : { text: value, file: null, start },
        );
        break;
      case "data-raw":
        data.push({ text: value, file: null, start });
        break;
      case "data-urlencode":
        data.push(urlencode(value, start, warn));
        break;
      case "form":
      case "form-string":
        parts.push(formPart(value, name === "form-string", start, warn));
        break;
      case "user": {
        const colon = value.indexOf(":");
        if (colon === -1) {
          warn(
            "missing-password",
            `“${written} ${value}” has no password. curl would ask for one.`,
            start,
            "Write “user:password”; the code uses an empty password.",
          );
          auth = { user: value, password: "" };
        } else {
          auth = { user: value.slice(0, colon), password: value.slice(colon + 1) };
        }
        break;
      }
      case "cookie":
        if (value.includes("=")) setHeader("Cookie", value);
        else
          warn(
            "cookie-file",
            `“${written} ${value}” reads cookies from a file. It is left out.`,
            start,
            "Write the cookies themselves, as “name=value; other=value”.",
          );
        break;
      case "user-agent":
        setHeader("User-Agent", value);
        break;
      case "referer":
        setHeader("Referer", value.replace(/;auto$/, ""));
        break;
      case "range":
        setHeader("Range", `bytes=${value}`);
        break;
      case "oauth2-bearer":
        setHeader("Authorization", `Bearer ${value}`);
        break;
      case "url":
        allUrls.push({ value, start });
        break;
      case "get":
        get = true;
        break;
      case "head":
        head = true;
        break;
      case "insecure":
        flags.insecure = true;
        break;
      case "location":
      case "location-trusted":
        flags.followRedirects = true;
        break;
      case "compressed":
        flags.compressed = true;
        break;
      case "globoff":
        globoff = true;
        break;
      default:
        // `--basic` is what curl does anyway.
        break;
    }
  }

  // `--url` can come before the URL without an option: the order in the command counts.
  allUrls.sort((a, b) => a.start - b.start);
  const [firstUrl, ...otherUrls] = allUrls;
  if (!firstUrl) {
    return err({
      code: "no-url",
      message: "The command has no URL.",
      hint: "Add the address to send the request to, such as https://example.com/api.",
    });
  }
  for (const other of otherUrls) {
    warn(
      "extra-url",
      `Only the first URL is converted. “${other.value.slice(0, 60)}” is left out.`,
      other.start,
      "Convert one command for each URL.",
    );
  }
  let url = /^[a-z][a-z\d+.-]*:\/\//i.test(firstUrl.value)
    ? firstUrl.value
    : `http://${firstUrl.value}`;
  if (!globoff && /[{}[\]]/.test(url)) {
    warn(
      "url-glob",
      "curl would read “[…]” and “{…}” in the URL as a list of URLs. The code uses the URL as it is.",
      firstUrl.start,
      "Add “-g” to the command to make this clear, or write the URLs one by one.",
    );
  }

  if (parts.length > 0 && data.length > 0) {
    return err({
      code: "conflicting-body",
      message: "The command has both “-F” and “-d”. curl refuses to send both.",
      hint: "Keep either the form fields or the data.",
      ...positionAt(command, data[0]?.start ?? 0),
    });
  }

  let body: RequestBody | null = null;
  if (get && data.length > 0) {
    for (const { file, start } of data) {
      if (file !== null)
        warn(
          "data-file",
          `With “-G”, “@${file}” is added to the URL as text, not read from the file.`,
          start,
        );
    }
    url += (url.includes("?") ? "&" : "?") + data.map(({ text }) => text).join("&");
  } else if (data.length === 1 && data[0]?.file != null) {
    body = { type: "file", path: data[0].file };
  } else if (data.length > 0) {
    const file = data.find((part) => part.file !== null);
    if (file) {
      warn(
        "data-file",
        `“@${file.file}” is sent as text: the code can read only a body that is one file.`,
        file.start,
        "Use one “-d @file” for the whole body.",
      );
    }
    body = { type: "text", text: data.map(({ text }) => text).join(isJson ? "" : "&") };
  } else if (parts.length > 0) {
    body = { type: "multipart", parts };
  }

  const has = (headerName: string) =>
    headers.some(({ name }) => name.toLowerCase() === headerName.toLowerCase()) ||
    removed.has(headerName.toLowerCase());
  if (body?.type === "text" || body?.type === "file") {
    if (!has("content-type")) setHeader("Content-Type", isJson ? "application/json" : FORM_TYPE);
  }
  if (isJson && !has("accept")) setHeader("Accept", "application/json");

  const resolvedMethod = method ?? (head ? "HEAD" : get ? "GET" : body ? "POST" : "GET");
  if (method === "GET" && body) {
    warn(
      "get-with-body",
      "The request is a GET with a body. Many servers and libraries ignore or refuse such a body.",
      options.find(({ name }) => name === "request")?.start ?? 0,
      "Use “-G” to put the data into the URL, or another method.",
    );
  }

  return ok(
    {
      method: resolvedMethod,
      url,
      headers: headers.filter(({ name }) => !removed.has(name.toLowerCase())),
      body,
      auth,
      ...flags,
    },
    warnings,
  );
}

/** `--data-urlencode`: `name=value`, `=value`, `value`, `name@file` or `@file`. */
function urlencode(value: string, start: number, warn: Warn): Data {
  // eslint-disable-next-line sonarjs/super-linear-regex -- anchored, and `.*` with the s flag ends every attempt
  const match = /^([^=@]*)([=@])?(.*)$/s.exec(value) as RegExpExecArray;
  const [, name = "", separator, rest = ""] = match;
  if (separator === "@") {
    warn(
      "data-file",
      `“${value}” reads and encodes a file. The file name is sent as text instead.`,
      start,
      "Put the content of the file into the command.",
    );
  }
  if (separator === undefined) return { text: encodeURIComponent(value), file: null, start };
  const encoded = encodeURIComponent(rest);
  return { text: name === "" ? encoded : `${name}=${encoded}`, file: null, start };
}

/** `-F name=value`, `-F name=@path;type=…;filename=…` or `-F name=<path`. */
function formPart(value: string, literal: boolean, start: number, warn: Warn): FormPart {
  const equals = value.indexOf("=");
  if (equals === -1) {
    warn(
      "invalid-form",
      `“${value}” is not a form field: it has no “=”.`,
      start,
      "Write fields as “name=value”, and files as “name=@path”.",
    );
    return { type: "field", name: value, value: "" };
  }
  const name = value.slice(0, equals);
  const content = value.slice(equals + 1);
  if (literal || !/^[@<]/.test(content)) return { type: "field", name, value: content };

  const [path = "", ...settings] = content.slice(1).split(";");
  if (content.startsWith("<")) {
    warn(
      "form-file-content",
      `“${name}=<${path}” uses the content of a file as the value. It is sent as a file upload instead.`,
      start,
    );
  }
  const setting = (key: string) => {
    const found = settings.find((part) => part.trim().startsWith(`${key}=`));
    return found
      ? found
          .trim()
          .slice(key.length + 1)
          .replace(/^"(.*)"$/, "$1")
      : null;
  };
  return {
    type: "file",
    name,
    path,
    filename: setting("filename") ?? path.split(/[/\\]/).at(-1) ?? path,
    contentType: setting("type"),
  };
}
