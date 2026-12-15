import { defineTool } from "@/registry/manifest";

export const urlEncoder = defineTool({
  id: "url-encoder",
  slug: "url-encoder",
  name: "URL Encoder, Decoder & Parser",
  description: "Encode and decode URLs, split them into parts and edit their query parameters.",
  category: "utilities",
  tags: ["url", "encode", "query"],
  keywords: [
    "percent encoding",
    "urlencode",
    "urldecode",
    "encodeuricomponent",
    "encodeuri",
    "form urlencoded",
    "querystring",
    "query string",
    "parameters",
    "parser",
    "uri",
    "escape",
  ],
  icon: "link",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-13",
  related: ["base64"],
});
