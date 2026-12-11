import { parse } from "yaml";
import { z } from "zod";

const schema = z.strictObject({
  title: z.string().min(1).max(60),
  /** One sentence for the page header and search engines. */
  description: z.string().min(1).max(160),
  /** Position among its siblings in the sidebar. Pages with the same order are sorted by title. */
  order: z.int().default(100),
});

export type Frontmatter = z.infer<typeof schema>;

const FRONTMATTER = /^---\n([\s\S]*?)\n---(?:\n|$)/;

/** Splits an MDX file into its frontmatter and body. Throws when the frontmatter is invalid. */
export function parseFrontmatter(
  source: string,
  file: string,
): { frontmatter: Frontmatter; body: string } {
  const match = FRONTMATTER.exec(source);
  if (!match) throw new Error(`${file}: no frontmatter. Start the file with --- and a title.`);

  let data: unknown;
  try {
    data = parse(match[1] ?? "");
  } catch (error) {
    throw new Error(`${file}: the frontmatter is not valid YAML.`, { cause: error });
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`${file}: invalid frontmatter.\n${z.prettifyError(result.error)}`);
  }
  return { frontmatter: result.data, body: source.slice(match[0].length) };
}
