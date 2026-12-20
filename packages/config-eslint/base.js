// @ts-check
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import sonarjs from "eslint-plugin-sonarjs";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Base config for every JS/TS workspace: type-aware typescript-eslint rules,
 * SonarJS rules for complexity and code smells, import ordering, unused-import
 * removal. Formatting is left to Prettier.
 */
export const base = defineConfig([
  globalIgnores(["**/dist/**", "**/out/**", "**/.next/**", "**/coverage/**", "**/.turbo/**"]),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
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

  {
    rules: {
      // Limits for new code. Functions over them are listed in each package's eslint.config.js.
      "sonarjs/cognitive-complexity": ["error", 15],
      complexity: ["error", 20],
      "max-depth": ["error", 4],

      // TypeScript checks argument types already, and knows that slice() takes undefined.
      "sonarjs/argument-type": "off",
      // Style, not smell: Prettier lays out nested ternaries and template literals readably.
      "sonarjs/no-nested-conditional": "off",
      "sonarjs/no-nested-template-literals": "off",
      // Read-only props would add Readonly<> to every component for little gain.
      "sonarjs/prefer-read-only-props": "off",
      // `void promise` marks a promise that is not awaited on purpose (no-floating-promises).
      "sonarjs/void-use": "off",
      // Keys are sorted by code unit on purpose: the output must not depend on the locale.
      "sonarjs/no-alphabetical-sort": "off",
      // Parsers and validators need long patterns; their tests cover them.
      "sonarjs/regex-complexity": "off",
      // The tools take URLs of every scheme, http and ws included.
      "sonarjs/no-clear-text-protocols": "off",
      // Scripts run pnpm, go and other dev tools from PATH on purpose.
      "sonarjs/no-os-command-from-path": "off",
      // unused-imports/no-unused-vars covers this, with the `_` prefix for values left out on purpose.
      "sonarjs/no-unused-vars": "off",
      // Calling match() with a global pattern returns every match, which exec() does not.
      "sonarjs/prefer-regexp-exec": "off",
      // The new:tool generator writes TODOs for the next steps on purpose.
      "sonarjs/todo-tag": "off",
    },
  },
  {
    files: [
      "**/*.{test,e2e,perf,bench}.{ts,tsx,js,mjs}",
      "**/e2e/**/*.{ts,tsx}",
      "**/test/**/*.{ts,tsx}",
      "**/playwright.config.ts",
    ],
    rules: {
      // Tests use simple patterns on known text, compare exact computed numbers, run the code
      // they generate and skip cases per browser.
      // Its findings about how tests are written are left to review.
      "sonarjs/super-linear-regex": "off",
      "sonarjs/no-floating-point-equality": "off",
      "sonarjs/code-eval": "off",
      "sonarjs/no-skipped-tests": "off",
      "sonarjs/cognitive-complexity": "off",
      complexity: "off",
      "sonarjs/assertions-in-tests": "off",
      "sonarjs/prefer-specific-assertions": "off",
      "sonarjs/no-fixed-wait-in-tests": "off",
      "sonarjs/function-return-type": "off",
      "sonarjs/reduce-initial-value": "off",
      "sonarjs/deprecation": "off",
    },
  },

  // Must stay last: turns off rules that conflict with Prettier.
  prettier,
]);

/**
 * Turns the complexity limits off for files written before they existed. Split a function
 * when you next change it, then take its file off the list.
 *
 * @param {string[]} files
 */
export const complexityBaseline = (files) => ({
  files,
  rules: {
    "sonarjs/cognitive-complexity": "off",
    complexity: "off",
    "max-depth": "off",
  },
});

export default base;
