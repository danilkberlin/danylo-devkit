import { compileMdx } from "./compile";
import type { DocEntry } from "./search";
import type { DocPage } from "./source";

/** One entry per page, for its description and introduction, and one per section. */
export async function createDocEntries(pages: readonly DocPage[]): Promise<DocEntry[]> {
  const entries = await Promise.all(
    pages.map(async ({ title, description, href, body, file }) => {
      const { sections } = await compileMdx(body, file);
      return sections.map(({ heading, text }): DocEntry =>
        heading
          ? { href: `${href}#${heading.id}`, page: title, heading: heading.text, text }
          : { href, page: title, text: `${description} ${text}`.trim() },
      );
    }),
  );
  return entries.flat();
}
