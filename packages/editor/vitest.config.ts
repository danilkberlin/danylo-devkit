import react from "@vitejs/plugin-react";
import { defineConfig, mergeConfig } from "vitest/config";

import { base } from "@devkit/config-vitest";

export default mergeConfig(
  base,
  defineConfig({
    plugins: [react()],
    test: { environment: "jsdom", setupFiles: ["./vitest.setup.ts"] },
  }),
);
