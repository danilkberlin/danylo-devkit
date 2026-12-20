/** What a curl command sends, independent of curl. The code generators read this. */
export interface HttpRequest {
  /** Upper case, such as `GET`. */
  method: string;
  /** With the query. `http://` is added when the command has no scheme, as curl does. */
  url: string;
  /** In order, including those that curl adds for the body, such as `Content-Type`. */
  headers: HttpHeader[];
  body: RequestBody | null;
  /** From `-u`; sent as Basic authentication. */
  auth: BasicAuth | null;
  /** `-L`: curl follows redirects only with it, most libraries always do. */
  followRedirects: boolean;
  /** `-k`: TLS certificates are not checked. */
  insecure: boolean;
  /** `--compressed`: the response may be compressed, and is decompressed. */
  compressed: boolean;
}

export interface HttpHeader {
  /** As written in the command. Names don't depend on case. */
  name: string;
  value: string;
}

export interface BasicAuth {
  user: string;
  password: string;
}

export type RequestBody =
  /** `-d`, `--data-raw`, `--json` and friends, joined with `&` as curl does. */
  | { type: "text"; text: string }
  /** `-d @file` or `--data-binary @file`: the file is read when the request is sent. */
  | { type: "file"; path: string }
  /** `-F`: `multipart/form-data`. */
  | { type: "multipart"; parts: FormPart[] };

export type FormPart =
  | { type: "field"; name: string; value: string }
  | {
      type: "file";
      name: string;
      path: string;
      /** From `;filename=`; the name of the file otherwise. */
      filename: string;
      /** From `;type=`. */
      contentType: string | null;
    };

/** Finds a header by its name, in any case. The last one wins, as with most servers. */
export function findHeader(headers: readonly HttpHeader[], name: string): string | null {
  const lower = name.toLowerCase();
  return headers.findLast((header) => header.name.toLowerCase() === lower)?.value ?? null;
}
