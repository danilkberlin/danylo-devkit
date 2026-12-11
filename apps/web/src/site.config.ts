const REPOSITORY_URL = "https://github.com/danilkberlin/danylo-devkit";

export interface SiteLink {
  label: string;
  /** A path starting with `/`, or a full URL for other sites. */
  href: string;
}

/** Site name, navigation and external links: the one place to change them. */
export const siteConfig = {
  name: "Danylo DevKit",
  description: "Privacy-first developer tools that run in your browser.",
  repositoryUrl: REPOSITORY_URL,
  headerLinks: [
    { label: "Tools", href: "/tools" },
    { label: "Categories", href: "/categories" },
    { label: "Docs", href: "/docs" },
    { label: "About", href: "/about" },
    { label: "GitHub", href: REPOSITORY_URL },
  ],
  footerLinks: [
    { label: "GitHub", href: REPOSITORY_URL },
    { label: "Docs", href: "/docs" },
    { label: "Report bug", href: `${REPOSITORY_URL}/issues/new?template=bug_report.yml` },
    { label: "Request feature", href: `${REPOSITORY_URL}/issues/new?template=feature_request.yml` },
    { label: "About", href: "/about" },
    { label: "License", href: `${REPOSITORY_URL}/blob/main/LICENSE` },
  ],
} as const satisfies {
  name: string;
  description: string;
  repositoryUrl: string;
  headerLinks: readonly SiteLink[];
  footerLinks: readonly SiteLink[];
};
