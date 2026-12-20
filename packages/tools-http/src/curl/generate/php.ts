import type { HttpRequest } from "../model";
import { indent, jsonBody, mergeHeaders } from "./shared";

/** PHP with Guzzle 7. */
export function generatePhp(request: HttpRequest): string {
  const { method, url, body, auth, insecure, compressed } = request;
  const options: [string, string][] = [];
  let usesUtils = false;

  const headers = mergeHeaders(request);
  if (headers.length > 0) {
    options.push([
      "headers",
      phpArray(headers.map(({ name, value }) => [phpString(name), phpString(value)])),
    ]);
  }

  const json = jsonBody(request);
  if (json) {
    options.push(["json", phpValue(json.value)]);
  } else if (body?.type === "text") {
    options.push(["body", phpString(body.text)]);
  } else if (body?.type === "file") {
    usesUtils = true;
    options.push(["body", `Utils::tryFopen(${phpString(body.path)}, 'r')`]);
  } else if (body?.type === "multipart") {
    const parts = body.parts.map((part) => {
      if (part.type === "field") {
        return phpArray([
          ["'name'", phpString(part.name)],
          ["'contents'", phpString(part.value)],
        ]);
      }
      usesUtils = true;
      return phpArray([
        ["'name'", phpString(part.name)],
        ["'contents'", `Utils::tryFopen(${phpString(part.path)}, 'r')`],
        ["'filename'", phpString(part.filename)],
        ...(part.contentType
          ? [
              ["'headers'", phpArray([["'Content-Type'", phpString(part.contentType)]])] as [
                string,
                string,
              ],
            ]
          : []),
      ]);
    });
    options.push(["multipart", phpList(parts)]);
  }

  if (auth) options.push(["auth", `[${phpString(auth.user)}, ${phpString(auth.password)}]`]);
  if (compressed) options.push(["decode_content", "'gzip, deflate'"]);
  if (insecure) options.push(["verify", "false"]);

  const lines = ["<?php", "", "require 'vendor/autoload.php';", "", "use GuzzleHttp\\Client;"];
  if (usesUtils) lines.push("use GuzzleHttp\\Psr7\\Utils;");
  lines.push("", "$client = new Client();", "");
  const args = `${phpString(method)}, ${phpString(url)}`;
  if (options.length === 0) {
    lines.push(`$response = $client->request(${args});`);
  } else {
    const entries = options.map(([key, value]) => [phpString(key), value] as [string, string]);
    lines.push(`$response = $client->request(${args}, ${phpArray(entries)});`);
  }
  lines.push(
    "",
    method === "HEAD"
      ? "echo $response->getStatusCode(), PHP_EOL, json_encode($response->getHeaders()), PHP_EOL;"
      : "echo $response->getStatusCode(), PHP_EOL, $response->getBody(), PHP_EOL;",
  );
  return `${lines.join("\n")}\n`;
}

const PHP_ESCAPES: Record<string, string> = {
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
  "\v": "\\v",
  "\f": "\\f",
  "\x1b": "\\e",
};

/**
 * A string in single quotes, where only `\` and `'` have a meaning. With line breaks or other
 * control characters, in double quotes with escapes: code is indented, and must not change them.
 */
export function phpString(text: string): string {
  // eslint-disable-next-line no-control-regex -- control characters are what this looks for
  if (!/[\x00-\x1f\x7f]/.test(text)) return `'${text.replace(/[\\']/g, "\\$&")}'`;
  const escaped = text.replace(
    // eslint-disable-next-line no-control-regex -- control characters are what this looks for
    /[\\"$\x00-\x1f\x7f]/g,
    (char) =>
      PHP_ESCAPES[char] ??
      (/[\\"$]/.test(char)
        ? `\\${char}`
        : `\\x${char.charCodeAt(0).toString(16).padStart(2, "0")}`),
  );
  return `"${escaped}"`;
}

function phpArray(entries: readonly (readonly [string, string])[]): string {
  if (entries.length === 0) return "[]";
  return `[\n    ${entries.map(([key, value]) => `${key} => ${indent(value, "    ")},`).join("\n    ")}\n]`;
}

function phpList(items: readonly string[]): string {
  if (items.length === 0) return "[]";
  return `[\n    ${items.map((item) => `${indent(item, "    ")},`).join("\n    ")}\n]`;
}

/** Writes a JSON value as PHP, so that `json_encode` gives it back. */
export function phpValue(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return String(value);
  if (typeof value === "number")
    return Number.isInteger(value) ? String(value) : JSON.stringify(value);
  if (typeof value === "string") return phpString(value);
  if (Array.isArray(value)) return phpList(value.map(phpValue));
  const entries = Object.entries(value as object);
  // An empty array would be written as `[]`, not `{}`.
  if (entries.length === 0) return "new \\stdClass()";
  const array = phpArray(entries.map(([key, item]) => [phpString(key), phpValue(item)]));
  // PHP turns keys such as '0' into numbers, and `json_encode` may then write a list.
  return entries.some(([key]) => /^(?:0|-?[1-9]\d*)$/.test(key)) ? `(object) ${array}` : array;
}
