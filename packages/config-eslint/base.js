// @ts-check
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Base config for every JS/TS workspace: type-aware typescript-eslint rules,
 * import ordering, unused-import removal. Formatting is left to Prettier.
 */
export const base = defineConfig([
  globalIgnores(["**/dist/**", "**/out/**", "**/.next/**", "**/coverage/**", "**/.turbo/**"]),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: globals.node,
    },
  },

  {
    plugins: {
      "simple-import-sort": simpleImportSort,
      "unused-imports": unusedImports,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],

      "simple-import-sort/imports": [
        "error",
        {
          groups: [
            // Side-effect imports (e.g. CSS)
            ["^\\u0000"],
            // Node built-ins
            ["^node:"],
            // Packages
            ["^@?\\w"],
            // Workspace packages
            ["^@devkit(/.*|$)"],
            // App alias
            ["^@/"],
            // Relative imports
            ["^\\."],
          ],
        },
      ],
      "simple-import-sort/exports": "error",

      // Replaced by unused-imports, which can auto-remove unused imports.
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          caughtErrors: "all",
          caughtErrorsIgnorePattern: "^_",
          ignoreRestSiblings: true,
          vars: "all",
          varsIgnorePattern: "^_",
        },
      ],
    },
  },

  // Must stay last: turns off rules that conflict with Prettier.
  prettier,
]);

export default base;
