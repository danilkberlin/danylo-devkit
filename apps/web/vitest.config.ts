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
    },
  }),
);
