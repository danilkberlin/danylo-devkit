import { getMessages } from "next-intl/server";

import { manifestText } from "@/i18n/manifest-text";
import { createOgImage } from "@/lib/og-image";
import { getTool, getTools } from "@/registry";
import { getCategory } from "@/registry/categories";

interface Context {
  params: Promise<{ file: string }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getTools().map(({ slug }) => ({ file: `${slug}.png` }));
}

/** `/og/tools/<slug>.png`: the preview image of a tool. */
export async function GET(_request: Request, { params }: Context) {
  const tool = getTool((await params).file.replace(/\.png$/, ""));
  if (!tool) return new Response(null, { status: 404 });
  const messages = await getMessages();
  const { name, description } = manifestText(messages, "tools", tool.id, tool);
  const category = getCategory(tool.category);

  return createOgImage({
    title: name,
    description,
    label: manifestText(messages, "categories", category.slug, category).name,
  });
}
