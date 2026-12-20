import { defineTool } from "@/registry/manifest";

export const headersAnalyzer = defineTool({
  id: "headers-analyzer",
  slug: "headers-analyzer",
  name: "HTTP Headers Analyzer",
  description:
    "Paste response headers to see what each one does, and check caching, CORS and security headers.",
  category: "http",
  tags: ["http", "headers", "security"],
  keywords: [
    "response headers",
    "security headers",
    "csp",
    "content security policy",
    "hsts",
    "cors",
    "cache-control",
    "set-cookie",
    "x-frame-options",
    "referrer-policy",
    "permissions-policy",
    "checker",
  ],
  icon: "shield",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-20",
  related: ["url-encoder"],
});
