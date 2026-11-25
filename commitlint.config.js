/**
 * Conventional Commits: `type(scope): subject`, e.g. `feat(json-formatter): add key sorting (DK-100)`.
 * Checked locally by the husky commit-msg hook and in CI for PR commits and the PR title.
 *
 * @type {import("@commitlint/types").UserConfig}
 */
const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "header-max-length": [2, "always", 100],
    // Bodies and footers may contain long URLs, tables (Renovate) or trailers.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};

export default config;
