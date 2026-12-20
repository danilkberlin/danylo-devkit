import { defineTool } from "@/registry/manifest";

export const curlConverter = defineTool({
  id: "curl-converter",
  slug: "curl-converter",
  name: "cURL Converter",
  description:
    "Turn a curl command into code for fetch, Python requests, PHP Guzzle, Go or Java, with warnings for what can't be converted.",
  category: "http",
  tags: ["curl", "http", "code generation"],
  keywords: [
    "curl to fetch",
    "curl to python",
    "curl to php",
    "curl to go",
    "curl to java",
    "requests",
    "guzzle",
    "httpclient",
    "net/http",
    "copy as curl",
    "devtools",
    "convert",
  ],
  icon: "terminal",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-20",
  related: ["url-encoder", "json-to-types"],
});
