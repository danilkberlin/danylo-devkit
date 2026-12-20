import type { HttpRequest } from "../model";
import { indent, jsonBody, mergeHeaders, quoted } from "./shared";

const SHORTCUTS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Python with the library `requests`. */
export function generatePython(request: HttpRequest): string {
  const { method, url, body, auth, insecure } = request;
  const blocks: string[] = [];
  const args: string[] = [];
  let opensFile = false;

  const headers = mergeHeaders(request);
  if (headers.length > 0) {
    blocks.push(
      `headers = ${dict(headers.map(({ name, value }) => [quoted(name), quoted(value)]))}`,
    );
    args.push("headers=headers");
  }

  const json = jsonBody(request);
  if (json) {
    blocks.push(`json_data = ${pythonValue(json.value)}`);
    args.push("json=json_data");
  } else if (body?.type === "text") {
    blocks.push(`data = ${quoted(body.text)}`);
    args.push("data=data");
  } else if (body?.type === "file") {
    opensFile = true;
    args.push("data=file");
  } else if (body?.type === "multipart") {
    const entries = body.parts.map((part): [string, string] =>
      part.type === "field"
        ? [quoted(part.name), `(None, ${quoted(part.value)})`]
        : [
            quoted(part.name),
            `(${[quoted(part.filename), `open(${quoted(part.path)}, "rb")`, ...(part.contentType ? [quoted(part.contentType)] : [])].join(", ")})`,
          ],
    );
    blocks.push(`files = ${dict(entries)}`);
    args.push("files=files");
  }

  if (auth) args.push(`auth=(${quoted(auth.user)}, ${quoted(auth.password)})`);
  if (insecure) args.push("verify=False");

  const fn = SHORTCUTS.has(method) ? `requests.${method.toLowerCase()}` : "requests.request";
  const all = [...(SHORTCUTS.has(method) ? [] : [quoted(method)]), quoted(url), ...args];
  const callLines =
    args.length === 0 ? `${fn}(${all.join(", ")})` : `${fn}(\n    ${all.join(",\n    ")},\n)`;
  const print =
    method === "HEAD"
      ? "print(response.status_code, response.headers)"
      : "print(response.status_code, response.text)";

  const lines = ["import requests", ""];
  if (insecure) {
    lines.push("# curl ran with -k: the TLS certificate is not checked.", "");
  }
  for (const block of blocks) lines.push(block, "");
  if (opensFile && body?.type === "file") {
    lines.push(
      `with open(${quoted(body.path)}, "rb") as file:`,
      `    response = ${indent(callLines, "    ")}`,
      "",
    );
  } else {
    lines.push(`response = ${callLines}`, "");
  }
  lines.push(print);
  return `${lines.join("\n")}\n`;
}

function dict(entries: readonly (readonly [string, string])[]): string {
  if (entries.length === 0) return "{}";
  return `{\n    ${entries.map(([key, value]) => `${key}: ${indent(value, "    ")},`).join("\n    ")}\n}`;
}

/** Writes a JSON value as a Python literal. */
export function pythonValue(value: unknown): string {
  if (value === null) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "number") return JSON.stringify(value);
  if (typeof value === "string") return quoted(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return `[\n    ${value.map((item) => `${indent(pythonValue(item), "    ")},`).join("\n    ")}\n]`;
  }
  return dict(
    Object.entries(value as object).map(([key, item]) => [quoted(key), pythonValue(item)]),
  );
}
