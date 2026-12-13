import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import packageJson from "./package.json";
import { currentLocale, localePath } from "./src/i18n/config";

const nextConfig: NextConfig = {
  // Every page is pre-rendered to static HTML in `out/` (served by Cloudflare Pages).
  output: "export",
  // Empty for English, `/<locale>` for others. Applied to links and assets automatically.
  basePath: localePath(currentLocale),
  // The image optimizer needs a server, which a static export doesn't have.
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_VERSION: packageJson.version },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
