import type messages from "../messages/en.json";

const REPOSITORY_URL = "https://github.com/danilkberlin/danylo-devkit";
const REPORT_BUG_URL = `${REPOSITORY_URL}/issues/new?template=bug_report.yml`;
const REQUEST_FEATURE_URL = `${REPOSITORY_URL}/issues/new?template=feature_request.yml`;
const REQUEST_TOOL_URL = `${REPOSITORY_URL}/issues/new?template=new_tool.yml`;

type NavKey = keyof (typeof messages)["nav"];

export interface SiteLink {
  /** Label: key in the `nav` messages. */
  key: NavKey;
  /** A path starting with `/`, or a full URL for other sites. */
  href: string;
}

/** Site name, navigation and external links: the one place to change them. */
export const siteConfig = {
  name: "Danylo DevKit",
  /** Set in `next.config.ts` from `package.json`. */
  version: process.env.NEXT_PUBLIC_VERSION ?? "dev",
  releasesUrl: `${REPOSITORY_URL}/releases`,
  repositoryUrl: REPOSITORY_URL,
  authorUrl: "https://github.com/danilkberlin",
  reportBugUrl: REPORT_BUG_URL,
  requestFeatureUrl: REQUEST_FEATURE_URL,
  requestToolUrl: REQUEST_TOOL_URL,
  headerLinks: [
    { key: "tools", href: "/tools" },
    { key: "categories", href: "/categories" },
    { key: "docs", href: "/docs" },
    { key: "about", href: "/about" },
    { key: "github", href: REPOSITORY_URL },
  ],
  footerLinks: [
    { key: "github", href: REPOSITORY_URL },
    { key: "docs", href: "/docs" },
    { key: "reportBug", href: REPORT_BUG_URL },
    { key: "requestFeature", href: REQUEST_FEATURE_URL },
    { key: "about", href: "/about" },
    { key: "license", href: `${REPOSITORY_URL}/blob/main/LICENSE` },
  ],
} as const satisfies {
  name: string;
  version: string;
  releasesUrl: string;
  repositoryUrl: string;
  authorUrl: string;
  reportBugUrl: string;
  requestFeatureUrl: string;
  requestToolUrl: string;
  headerLinks: readonly SiteLink[];
  footerLinks: readonly SiteLink[];
};
