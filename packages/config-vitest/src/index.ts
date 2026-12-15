import { defineConfig, mergeConfig } from "vitest/config";

/** Minimum coverage for tool logic packages (Definition of Done). */
export const TOOLS_COVERAGE_THRESHOLD = 80;

/**
 * Shared by every workspace: unit tests live next to the code as `*.test.ts(x)`,
 * coverage is collected with V8 for all source files (not only the ones a test imports).
 * Coverage is opt-in per run: `vitest run --coverage`.
 */
export const base = defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Tests with a lot of input take seconds when the CPU is busy, e.g. when Turborepo tests all
    // packages at once. The default of 5 seconds is too short for that.
    testTimeout: 30_000,
    // Calls between our modules are a little slower here than in the built site. That is the
    // same in every run, so results stay comparable.
    benchmark: { suppressExportGetterWarnings: true },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.{test,bench}.{ts,tsx}", "src/**/*.e2e.ts", "src/**/*.d.ts"],
      reporter: ["text", "html", "lcov"],
    },
  },
});

/** Pure TypeScript packages: Node environment, no DOM. */
export const library = mergeConfig(base, defineConfig({ test: { environment: "node" } }));

/**
 * `packages/tools-*`: the library preset plus an 80% coverage threshold on
 * lines, functions, branches and statements. `vitest run --coverage` fails below it.
 */
export const tools = mergeConfig(
  library,
  defineConfig({
    test: {
      coverage: {
        thresholds: {
          lines: TOOLS_COVERAGE_THRESHOLD,
          functions: TOOLS_COVERAGE_THRESHOLD,
          branches: TOOLS_COVERAGE_THRESHOLD,
          statements: TOOLS_COVERAGE_THRESHOLD,
        },
      },
    },
  }),
);
