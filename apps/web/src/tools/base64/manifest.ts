import { defineTool } from "@/registry/manifest";

export const base64 = defineTool({
  id: "base64",
  slug: "base64",
  name: "Base64 Encoder & Decoder",
  description: "Convert text and files to Base64, Base64URL or data URLs and back, with a preview.",
  category: "utilities",
  tags: ["base64", "encode", "decode"],
  keywords: [
    "base64url",
    "data url",
    "data uri",
    "url safe",
    "btoa",
    "atob",
    "image to base64",
    "base64 to image",
    "file",
    "utf-8",
    "basic auth",
  ],
  icon: "binary",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-13",
  featured: true,
  related: ["jwt-debugger", "hash-generator", "url-encoder"],
});
