import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMessages } from "next-intl/server";

import { ToolLoader } from "@/components/tool/tool-loader";
import { ToolPage } from "@/components/tool/tool-page";
import { manifestText } from "@/i18n/manifest-text";
import { getRelated, getTool, getTools } from "@/registry";
import { siteConfig } from "@/site.config";

interface Props {
  params: Promise<{ slug: string }>;
}

// Every tool is prerendered; other slugs are 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getTools().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = getTool((await params).slug);
  if (!tool) return {};
  const { name, description } = manifestText(await getMessages(), "tools", tool.id, tool);
  return { title: `${name} · ${siteConfig.name}`, description };
}

export default async function Page({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} related={getRelated(tool)}>
      <ToolLoader id={tool.id} />
    </ToolPage>
  );
}
