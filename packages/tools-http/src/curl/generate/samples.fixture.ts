import type { HttpRequest } from "../model";
import { parseCurl } from "../parse";

const parse = (command: string): HttpRequest => {
  const result = parseCurl(command);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

/** Requests that cover every part of the model, for snapshots and syntax checks. */
export const SAMPLES = {
  get: parse("curl https://api.example.com/items?page=2"),
  json: parse(
    `curl https://api.example.com/orders -H 'Accept: application/json' -b 'a=1' -b 'b=2' --json '{"name":"Ada","tags":["x"],"meta":{},"paid":true,"note":null,"0":1.5}'`,
  ),
  form: parse("curl -X PUT -d 'q=tea&size=2' https://api.example.com/search"),
  file: parse(
    "curl --data-binary @payload.json -H 'Content-Type: application/json' https://api.example.com/upload",
  ),
  multipart: parse(
    "curl -F name=Ada -F 'avatar=@photos/me.png;type=image/png' -F doc=@cv.pdf https://api.example.com/profile",
  ),
  auth: parse("curl -k --compressed -u 'ada:s3cr€t' https://api.example.com/me"),
  head: parse("curl -I https://example.com"),
  custom: parse("curl -X PURGE https://cdn.example.com/a"),
  strings: parse(
    String.raw`curl 'https://example.com/a?q=$x' -H "X-Quote: it's \"quoted\" \\ \$HOME" --data-raw $'line 1\nline 2 \u00e9 \'q\' {"not":json'`,
  ),
  restricted: parse(
    "curl -H 'Host: a.example' -H 'Connection: keep-alive' -H 'Content-Length: 3' -d abc http://10.0.0.1/",
  ),
  longNumber: parse(`curl --json '{"id":12345678901234567890}' https://example.com`),
};
