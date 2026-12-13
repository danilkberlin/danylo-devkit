import { currentLocale } from "@/i18n/config";
import { absoluteUrl } from "@/lib/site-url";
import type { ToolManifest } from "@/registry/manifest";
import { siteConfig } from "@/site.config";

interface ToolPageText {
  name: string;
  description: string;
  /** Title of the catalog, for the breadcrumb. */
  catalog: string;
}

/** schema.org data of a tool page: the tool as a free web application, and its breadcrumb. */
export function toolStructuredData(
  tool: ToolManifest,
  { name, description, catalog }: ToolPageText,
) {
  const url = absoluteUrl(`/tools/${tool.slug}`);
  const breadcrumb = [
    { name: siteConfig.name, item: absoluteUrl("/") },
    { name: catalog, item: absoluteUrl("/tools") },
    { name, item: url },
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["SoftwareApplication", "WebApplication"],
        "@id": `${url}#app`,
        name,
        description,
        url,
        image: absoluteUrl(`/og/tools/${tool.slug}.png`),
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        inLanguage: currentLocale,
        keywords: tool.tags.join(", "),
        datePublished: tool.addedAt,
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: 0, priceCurrency: "EUR" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumb.map((entry, index) => ({
          "@type": "ListItem",
          position: index + 1,
          ...entry,
        })),
      },
    ],
  };
}

/** JSON for a `<script>` element: text such as `</script>` can't end the element. */
export function toScriptJson(data: object): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
