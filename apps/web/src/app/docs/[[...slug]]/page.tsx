import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { DocsPager, DocsSidebar, TableOfContents } from "@/components/docs/docs-nav";
import { DocsSearch } from "@/components/docs/docs-search";
import { mdxComponents } from "@/components/docs/mdx-components";
import { getDocPages, getDocs } from "@/lib/docs";
import { compileMdx } from "@/lib/docs/compile";
import { pageMetadata } from "@/lib/page-metadata";

interface Props {
  params: Promise<{ slug?: string[] }>;
}

// Every page is prerendered; other slugs are 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getDocPages().map(({ slug }) => ({ slug }));
}

async function findIndex(params: Props["params"]): Promise<number> {
  const path = ((await params).slug ?? []).join("/");
  return getDocPages().findIndex(({ slug }) => slug.join("/") === path);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getDocPages()[await findIndex(params)];
  if (!page) return {};
  const t = await getTranslations("nav");
  return pageMetadata({
    // Tells the documentation of a tool from the tool itself.
    title: `${page.title} · ${t("docs")}`,
    description: page.description,
    path: page.href,
  });
}

export default async function Page({ params }: Props) {
  const index = await findIndex(params);
  const pages = getDocPages();
  const page = pages[index];
  if (!page) notFound();
  const { Content, headings } = await compileMdx(page.body, page.file);

  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-8 px-4 py-8 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_14rem]">
      <DocsSidebar key={page.href} docs={getDocs()} currentHref={page.href} />
      <DocsSearch
        key={`search:${page.href}`}
        aside={headings.length > 0 && <TableOfContents headings={headings} />}
      >
        {/* The docs are written in English only. */}
        <article lang="en" className="flex flex-col gap-6">
          <header className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">{page.title}</h1>
            <p className="text-lg text-muted-foreground">{page.description}</p>
          </header>
          <div className="prose">
            <Content components={mdxComponents} />
          </div>
        </article>
        <DocsPager previous={pages[index - 1]} next={pages[index + 1]} />
      </DocsSearch>
    </div>
  );
}
