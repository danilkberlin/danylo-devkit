import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const baseURL = `http://127.0.0.1:${PORT}`;
const isCI = Boolean(process.env.CI);

/**
 * E2E tests run against the static export in `out/` (run `pnpm build` first;
 * `pnpm e2e` from the repo root does this through Turborepo).
 * Test files: `e2e/*.e2e.ts` for site-wide checks, `src/tools/<id>/<id>.e2e.ts` per tool.
 */
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  testIgnore: ["**/node_modules/**", "out/**", ".next/**"],
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    {
      // 360px is the narrowest width we support.
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 } },
    },
    {
      // Timing tests, `*.perf.ts`: after everything else, so nothing competes for the CPU.
      name: "performance",
      testMatch: /.*\.perf\.ts$/,
      dependencies: ["chromium", "firefox", "webkit", "mobile"],
      workers: 1,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // `serve` mimics Cloudflare Pages: clean URLs and 404.html for unknown paths.
    command: `serve out --listen tcp://127.0.0.1:${PORT} --no-clipboard --no-request-logging`,
    url: baseURL,
    reuseExistingServer: !isCI,
  },
});
