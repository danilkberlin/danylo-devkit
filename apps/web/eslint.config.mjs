import { defineConfig } from "eslint/config";

import { complexityBaseline } from "@devkit/config-eslint/base";
import next from "@devkit/config-eslint/next";

const message = "UI text belongs in messages/en.json. Use useTranslations() or getTranslations().";
const WORD = "/\\p{L}{2,}/u";
// Attributes, and fields of objects passed to components, that users see or hear.
const TEXT_NAMES = "/^(aria-label|aria-description|alt|title|placeholder|label|description|idle)$/";

const hardCodedText = [
  `JSXText[value=${WORD}]`,
  `JSXElement > JSXExpressionContainer Literal[value=${WORD}]:not(JSXAttribute *):not(CallExpression *):not(BinaryExpression *)`,
  `JSXAttribute[name.name=${TEXT_NAMES}] > Literal[value=${WORD}]`,
  `JSXAttribute[name.name=${TEXT_NAMES}] TemplateElement[value.raw=${WORD}]`,
  `JSXAttribute Property[key.name=${TEXT_NAMES}] > Literal[value=${WORD}]`,
  `CallExpression[callee.name='toast'] > Literal[value=${WORD}]`,
  `CallExpression[callee.object.name='toast'] > Literal[value=${WORD}]`,
].map((selector) => ({ selector, message }));

export default defineConfig([
  ...next,
  {
    files: ["src/**/*.tsx"],
    // Internal pages and tests aren't translated.
    ignores: ["src/app/dev/**", "**/*.test.tsx", "src/test/**"],
    rules: { "no-restricted-syntax": ["error", ...hardCodedText] },
  },
  complexityBaseline(["src/registry/validate.ts", "src/tools/regex-tester/regex-tester.tsx"]),
]);
