/** @type {import("prettier").Config & import("prettier-plugin-tailwindcss").PluginOptions} */
const config = {
  printWidth: 100,
  plugins: ["prettier-plugin-tailwindcss"],
  // Tailwind v4 entry point, used to sort utility classes.
  tailwindStylesheet: "./apps/web/src/app/globals.css",
  tailwindFunctions: ["cn", "cva"],
  overrides: [
    {
      // Code in the docs shows exact input and output of the tools.
      files: "apps/web/content/docs/**/*.mdx",
      options: { embeddedLanguageFormatting: "off" },
    },
  ],
};

export default config;
