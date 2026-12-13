import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMessages, getTranslations } from "next-intl/server";

import { mdxComponents } from "@/components/docs/mdx-components";
import { ToolDocs } from "@/components/tool/tool-docs";
import { ToolLoader } from "@/components/tool/tool-loader";
import { ToolPage } from "@/components/tool/tool-page";
import { manifestText } from "@/i18n/manifest-text";
import { getDocPages } from "@/lib/docs";
import { compileMdx } from "@/lib/docs/compile";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";
import { pageMetadata } from "@/lib/page-metadata";
import { toolStructuredData, toScriptJson } from "@/lib/structured-data";
import { getRelated, getTool, getTools } from "@/registry";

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
  return pageMetadata({
    title: name,
    description,
    path: `/tools/${tool.slug}`,
    image: `/og/tools/${tool.slug}.png`,
  });
}

export default async function Page({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();
  const doc = findToolDoc(getDocPages(), tool.slug);
  if (!doc) notFound();
  const { Content } = await compileMdx(getSection(doc, "How to use"), doc.file);

  const structuredData = toolStructuredData(tool, {
    ...manifestText(await getMessages(), "tools", tool.id, tool),
    catalog: (await getTranslations("catalog"))("title"),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toScriptJson(structuredData) }}
      />
      <ToolPage
        tool={tool}
        related={getRelated(tool)}
        documentation={
          <ToolDocs href={doc.href}>
            <Content components={mdxComponents} />
          </ToolDocs>
        }
      >
        <ToolLoader id={tool.id} />
      </ToolPage>
    </>
  );
}
