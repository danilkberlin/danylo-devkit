import { defineTool } from "@/registry/manifest";

export const hashGenerator = defineTool({
  id: "hash-generator",
  slug: "hash-generator",
  name: "Hash Generator",
  description:
    "Calculate MD5, SHA-1, SHA-2, SHA-3 and HMAC of text or files, and compare with a checksum.",
  category: "security",
  tags: ["hash", "checksum", "hmac"],
  keywords: [
    "md5",
    "sha1",
    "sha256",
    "sha384",
    "sha512",
    "sha2",
    "sha3",
    "digest",
    "fingerprint",
    "integrity",
    "verify download",
    "file hash",
    "sha256sum",
    "base64",
  ],
  icon: "hash",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-13",
  featured: true,
  related: ["uuid-generator", "jwt-debugger"],
});
