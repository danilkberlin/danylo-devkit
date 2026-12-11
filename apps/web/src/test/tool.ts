import { defineTool, type ToolManifest } from "@/registry/manifest";

/** A valid manifest for tests; override what the test is about. */
export function makeTool(id: string, overrides: Partial<ToolManifest> = {}): ToolManifest {
  return defineTool({
    id,
    slug: id,
    name: id,
    description: `Description of ${id}.`,
    category: "json",
    tags: ["test"],
    icon: "braces",
    status: "beta",
    runsOn: "client",
    addedAt: "2026-12-11",
    load: () => Promise.resolve({ default: () => null }),
    ...overrides,
  });
}
