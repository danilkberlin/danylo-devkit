import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is pre-rendered to static HTML in `out/` (served by Cloudflare Pages).
  output: "export",
  // The image optimizer needs a server, which a static export doesn't have.
  images: { unoptimized: true },
};

export default nextConfig;
