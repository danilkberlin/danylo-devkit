import type { HttpRequest } from "../model";
import { basicToken, indent, isLatin1, jsonBody, mergeHeaders, quoted } from "./shared";

/** JavaScript with `fetch`, for Node 20 and later; without files, for browsers too. */
export function generateFetch(request: HttpRequest): string {
  const { method, url, body, auth, insecure } = request;
  const imports: string[] = [];
  const before: string[] = [];
  const options: string[] = [];

  if (method !== "GET") options.push(`method: ${quoted(method)},`);

  const headers = mergeHeaders(request).map(
    ({ name, value }) => `${quoted(name)}: ${quoted(value)},`,
  );
  if (auth) {
    const credentials = `${auth.user}:${auth.password}`;
    const value = isLatin1(credentials)
      ? `\`Basic \${btoa(${quoted(credentials)})}\``
      : quoted(`Basic ${basicToken(auth.user, auth.password)}`);
    headers.push(`Authorization: ${value},`);
  }
  if (headers.length > 0) options.push(`headers: {\n  ${headers.join("\n  ")}\n},`);

  const json = jsonBody(request);
  if (json) {
    options.push(`body: JSON.stringify(${JSON.stringify(json.value, null, 2)}),`);
  } else if (body?.type === "text") {
    options.push(`body: ${quoted(body.text)},`);
  } else if (body?.type === "file") {
    imports.push(`import { readFile } from "node:fs/promises";`);
    options.push(`body: await readFile(${quoted(body.path)}),`);
  } else if (body?.type === "multipart") {
    before.push("const form = new FormData();");
    for (const part of body.parts) {
      if (part.type === "field") {
        before.push(`form.append(${quoted(part.name)}, ${quoted(part.value)});`);
        continue;
      }
      if (!imports.some((line) => line.includes("openAsBlob"))) {
        imports.push(`import { openAsBlob } from "node:fs";`);
      }
      const type = part.contentType ? `, { type: ${quoted(part.contentType)} }` : "";
      before.push(
        `form.append(${quoted(part.name)}, await openAsBlob(${quoted(part.path)}${type}), ${quoted(part.filename)});`,
      );
    }
    options.push("body: form,");
  }

  const lines: string[] = [];
  if (imports.length > 0) lines.push(...imports, "");
  if (insecure) {
    lines.push(
      "// curl ran with -k, which doesn't check the TLS certificate. fetch always checks it.",
    );
  }
  if (before.length > 0) lines.push(...before, "");
  const init = options.length > 0 ? `, {\n  ${indent(options.join("\n"), "  ")}\n}` : "";
  lines.push(`const response = await fetch(${quoted(url)}${init});`, "");
  lines.push(
    request.method === "HEAD"
      ? "console.log(response.status, Object.fromEntries(response.headers));"
      : "console.log(response.status, await response.text());",
  );
  return `${lines.join("\n")}\n`;
}
