import type { HttpRequest } from "../model";
import { mergeHeaders, wellFormed } from "./shared";

/** Headers that Go's client sets itself; it ignores or refuses them in `Header`. */
const SET_BY_GO = new Set(["content-length", "connection", "transfer-encoding"]);

/** Go with `net/http`. The code is formatted as `gofmt` does it. */
export function generateGo(request: HttpRequest): string {
  const { method, url, body, auth, insecure } = request;
  const imports = new Set(["fmt", "io", "net/http"]);
  const lines: string[] = [];
  let bodyName = "nil";

  if (body?.type === "text") {
    imports.add("strings");
    lines.push(`body := strings.NewReader(${goString(body.text)})`, "");
    bodyName = "body";
  } else if (body?.type === "file") {
    imports.add("os");
    lines.push(
      `body, err := os.Open(${goString(body.path)})`,
      "check(err)",
      "defer body.Close()",
      "",
    );
    bodyName = "body";
  } else if (body?.type === "multipart") {
    imports.add("bytes");
    imports.add("mime/multipart");
    lines.push("var body bytes.Buffer", "form := multipart.NewWriter(&body)");
    for (const part of body.parts) {
      if (part.type === "field") {
        lines.push(`check(form.WriteField(${goString(part.name)}, ${goString(part.value)}))`);
        continue;
      }
      imports.add("os");
      imports.add("net/textproto");
      lines.push(
        `addFile(form, ${goString(part.name)}, ${goString(part.path)}, ${goString(part.filename)}, ${goString(part.contentType ?? "application/octet-stream")})`,
      );
    }
    lines.push("check(form.Close())", "");
    bodyName = "&body";
  }

  lines.push(
    `req, err := http.NewRequest(${goString(method)}, ${goString(url)}, ${bodyName})`,
    "check(err)",
  );
  for (const { name, value } of mergeHeaders(request)) {
    const key = name.toLowerCase();
    if (key === "host") lines.push(`req.Host = ${goString(value)}`);
    else if (SET_BY_GO.has(key)) lines.push(`// Go sets ${goString(name)} itself.`);
    else lines.push(`req.Header.Set(${goString(name)}, ${goString(value)})`);
  }
  if (body?.type === "multipart")
    lines.push(`req.Header.Set("Content-Type", form.FormDataContentType())`);
  if (auth) lines.push(`req.SetBasicAuth(${goString(auth.user)}, ${goString(auth.password)})`);
  lines.push("");

  if (insecure) {
    imports.add("crypto/tls");
    lines.push(
      "// curl ran with -k: the TLS certificate is not checked.",
      "client := &http.Client{Transport: &http.Transport{",
      "\tTLSClientConfig: &tls.Config{InsecureSkipVerify: true},",
      "}}",
    );
  } else {
    lines.push("client := &http.Client{}");
  }
  lines.push(
    "resp, err := client.Do(req)",
    "check(err)",
    "defer resp.Body.Close()",
    "",
    "data, err := io.ReadAll(resp.Body)",
    "check(err)",
    "fmt.Println(resp.StatusCode, string(data))",
  );

  const functions = ["func check(err error) {\n\tif err != nil {\n\t\tpanic(err)\n\t}\n}"];
  if (body?.type === "multipart" && body.parts.some((part) => part.type === "file")) {
    functions.push(ADD_FILE);
  }

  const importBlock = [...imports]
    .sort()
    .map((name) => `\t"${name}"`)
    .join("\n");
  const main = lines
    .map((line) => (line === "" ? "" : `\t${line.replaceAll("\n", "\n\t")}`))
    .join("\n");
  return `package main\n\nimport (\n${importBlock}\n)\n\nfunc main() {\n${main}\n}\n\n${functions.join("\n\n")}\n`;
}

const ADD_FILE = `// addFile adds a file to the form, with its content type.
func addFile(form *multipart.Writer, name, path, filename, contentType string) {
\tfile, err := os.Open(path)
\tcheck(err)
\tdefer file.Close()

\theader := make(textproto.MIMEHeader)
\theader.Set("Content-Disposition", fmt.Sprintf(\`form-data; name=%q; filename=%q\`, name, filename))
\theader.Set("Content-Type", contentType)
\tpart, err := form.CreatePart(header)
\tcheck(err)
\t_, err = io.Copy(part, file)
\tcheck(err)
}`;

/**
 * A Go string: raw in backquotes when that is readable, such as for JSON, otherwise in double
 * quotes with escapes. Go source must be UTF-8, so a half emoji becomes U+FFFD.
 */
export function goString(text: string): string {
  const valid = wellFormed(text);
  // eslint-disable-next-line no-control-regex -- control characters can't be in a raw string
  if (/["\\]/.test(valid) && !/[`\r\x00-\x08\x0b-\x1f\x7f]/.test(valid) && !valid.includes("\n")) {
    return `\`${valid}\``;
  }
  return JSON.stringify(valid);
}
