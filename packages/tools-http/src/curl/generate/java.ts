import type { HttpRequest } from "../model";
import { mergeHeaders } from "./shared";

/** Headers that `HttpClient` refuses: it sets them itself. */
const RESTRICTED = new Set(["connection", "content-length", "expect", "host", "upgrade"]);

const JAVA_ESCAPES: Record<string, string> = {
  "\\": "\\\\",
  '"': '\\"',
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
  "\b": "\\b",
  "\f": "\\f",
};

/** Java 11 or later with `java.net.http.HttpClient`, in a class `Main`. */
export function generateJava(request: HttpRequest): string {
  const { method, url, body, auth, insecure, compressed } = request;
  const imports = new Set([
    "java.net.URI",
    "java.net.http.HttpClient",
    "java.net.http.HttpRequest",
    "java.net.http.HttpResponse",
  ]);
  const before: string[] = [];
  const builder: string[] = [`.uri(URI.create(${javaString(url)}))`];
  const comments: string[] = [];
  let publisher: string | null = null;

  if (body?.type === "text") {
    publisher = `HttpRequest.BodyPublishers.ofString(${javaString(body.text)})`;
  } else if (body?.type === "file") {
    imports.add("java.nio.file.Path");
    publisher = `HttpRequest.BodyPublishers.ofFile(Path.of(${javaString(body.path)}))`;
  } else if (body?.type === "multipart") {
    imports.add("java.io.ByteArrayOutputStream");
    imports.add("java.nio.charset.StandardCharsets");
    imports.add("java.util.UUID");
    before.push(
      `String boundary = "devkit-" + UUID.randomUUID();`,
      "ByteArrayOutputStream body = new ByteArrayOutputStream();",
    );
    for (const part of body.parts) {
      if (part.type === "field") {
        before.push(
          `addField(body, boundary, ${javaString(part.name)}, ${javaString(part.value)});`,
        );
      } else {
        imports.add("java.nio.file.Files");
        imports.add("java.nio.file.Path");
        before.push(
          `addFile(body, boundary, ${javaString(part.name)}, Path.of(${javaString(part.path)}), ${javaString(part.filename)}, ${javaString(part.contentType ?? "application/octet-stream")});`,
        );
      }
    }
    before.push(`body.write(("--" + boundary + "--\\r\\n").getBytes(StandardCharsets.UTF_8));`, "");
    builder.push(`.header("Content-Type", "multipart/form-data; boundary=" + boundary)`);
    publisher = "HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())";
  }

  for (const { name, value } of mergeHeaders(request)) {
    if (RESTRICTED.has(name.toLowerCase())) {
      comments.push(`// HttpClient sets ${javaString(name)} itself.`);
      continue;
    }
    builder.push(`.header(${javaString(name)}, ${javaString(value)})`);
  }
  if (auth) {
    imports.add("java.nio.charset.StandardCharsets");
    imports.add("java.util.Base64");
    const credentials = javaString(`${auth.user}:${auth.password}`);
    builder.push(
      `.header("Authorization", "Basic " + Base64.getEncoder().encodeToString(${credentials}.getBytes(StandardCharsets.UTF_8)))`,
    );
  }

  if (method === "GET" && !publisher) builder.push(".GET()");
  else if (method === "DELETE" && !publisher) builder.push(".DELETE()");
  else if ((method === "POST" || method === "PUT") && publisher)
    builder.push(`.${method}(${publisher})`);
  else
    builder.push(
      `.method(${javaString(method)}, ${publisher ?? "HttpRequest.BodyPublishers.noBody()"})`,
    );
  builder.push(".build();");

  if (insecure) comments.push("// curl ran with -k. HttpClient always checks the TLS certificate.");
  if (compressed)
    comments.push("// curl ran with --compressed. HttpClient doesn't decompress responses.");

  const main = [
    ...comments,
    ...(comments.length > 0 ? [""] : []),
    ...before,
    "HttpClient client = HttpClient.newBuilder()",
    "        .followRedirects(HttpClient.Redirect.NORMAL)",
    "        .build();",
    "",
    "HttpRequest request = HttpRequest.newBuilder()",
    ...builder.map((line) => `        ${line}`),
    "",
    "HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());",
    "System.out.println(response.statusCode());",
    method === "HEAD"
      ? "System.out.println(response.headers().map());"
      : "System.out.println(response.body());",
  ];

  const helpers =
    body?.type === "multipart"
      ? multipartHelpers(body.parts.some((part) => part.type === "file"))
      : [];
  const importLines = [...imports].sort().map((name) => `import ${name};`);
  const methodLines = main.map((line) => (line === "" ? "" : `        ${line}`));
  return [
    ...importLines,
    "",
    "public class Main {",
    "    public static void main(String[] args) throws Exception {",
    ...methodLines,
    "    }",
    ...helpers.flatMap((helper) => ["", helper]),
    "}",
    "",
  ].join("\n");
}

function multipartHelpers(hasFiles: boolean): string[] {
  const field = `    static void addField(ByteArrayOutputStream body, String boundary, String name, String value) throws Exception {
        String part = "--" + boundary + "\\r\\n"
                + "Content-Disposition: form-data; name=\\"" + name + "\\"\\r\\n\\r\\n"
                + value + "\\r\\n";
        body.write(part.getBytes(StandardCharsets.UTF_8));
    }`;
  const file = `    static void addFile(ByteArrayOutputStream body, String boundary, String name, Path path, String filename, String contentType) throws Exception {
        String head = "--" + boundary + "\\r\\n"
                + "Content-Disposition: form-data; name=\\"" + name + "\\"; filename=\\"" + filename + "\\"\\r\\n"
                + "Content-Type: " + contentType + "\\r\\n\\r\\n";
        body.write(head.getBytes(StandardCharsets.UTF_8));
        body.write(Files.readAllBytes(path));
        body.write("\\r\\n".getBytes(StandardCharsets.UTF_8));
    }`;
  return hasFiles ? [field, file] : [field];
}

/**
 * A Java string. Control characters become octal escapes, and halves of emoji `\\u` escapes:
 * the file must be UTF-8. `\\u000a` would break the code, because Java reads `\\u` escapes first.
 */
export function javaString(text: string): string {
  let result = "";
  for (const char of text) {
    const code = char.charCodeAt(0);
    const escape = JAVA_ESCAPES[char];
    if (escape) result += escape;
    else if (code < 0x20 || code === 0x7f) result += `\\${code.toString(8).padStart(3, "0")}`;
    // A whole emoji has two code units; a lone half has one.
    else if (char.length === 1 && code >= 0xd800 && code <= 0xdfff)
      result += `\\u${code.toString(16)}`;
    else result += char;
  }
  return `"${result}"`;
}
