import { defineTool } from "@/registry/manifest";

export const uuidGenerator = defineTool({
  id: "uuid-generator",
  slug: "uuid-generator",
  name: "UUID Generator & Inspector",
  description: "Generate UUIDs of version 4, 7, 1 and 5, and see what a UUID says about itself.",
  category: "security",
  tags: ["uuid", "guid", "random"],
  keywords: [
    "identifier",
    "unique id",
    "uuid v4",
    "uuid v7",
    "uuid v1",
    "uuid v5",
    "primary key",
    "namespace",
    "bulk",
    "decode",
    "timestamp",
    "urn",
  ],
  icon: "fingerprint",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-13",
  featured: true,
});
