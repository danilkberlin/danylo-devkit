import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vitest/config";

import { base } from "@devkit/config-vitest";

export default mergeConfig(
  base,
  defineConfig({
    plugins: [react()],
    resolve: {
      // Resolve the `@/` alias from tsconfig.json.
      tsconfigPaths: true,
    },
    test: {
      environment: "jsdom",
      // Added to the files in src/.
      include: ["scripts/**/*.test.ts"],
      setupFiles: ["./vitest.setup.ts"],
      // Tests that type into whole tools take seconds when the CPU is busy, e.g. when Turborepo
      // tests all packages at once. The default of 5 seconds is too short for that.
      testTimeout: 30_000,
    },
  }),
);
