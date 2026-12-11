import Link from "next/link";

import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

/** Links to related tools; nothing when there are none. */
export function RelatedTools({ tools }: { tools: readonly ToolManifest[] }) {
  if (tools.length === 0) return null;

  return (
    <section aria-labelledby="related-tools" className="flex flex-col gap-4 border-t pt-6">
      <h2 id="related-tools" className="text-lg font-semibold">
        Related tools
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tools.map((tool) => {
          const Icon = icons[tool.icon];
          return (
            <li
              key={tool.id}
              className="relative flex flex-col gap-1 rounded-lg border bg-card p-4 transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <Link
                href={`/tools/${tool.slug}`}
                prefetch={false}
                className="flex items-center gap-2 font-medium outline-none after:absolute after:inset-0"
              >
                <Icon className="size-4" aria-hidden="true" />
                {tool.name}
              </Link>
              <p className="text-sm text-muted-foreground">{tool.description}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
