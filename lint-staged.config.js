import path from "node:path";

/**
 * Runs before each commit (.husky/pre-commit) on the staged files only.
 * ESLint runs in the workspace of each file, so it uses that workspace's config and tsconfig.
 */

const root = import.meta.dirname;

/** @param {string[]} files */
function eslint(files) {
  /** @type {Map<string, string[]>} */
  const byWorkspace = new Map();
  for (const file of files) {
    const [top, name] = path.relative(root, file).split(path.sep);
    const workspace = `${top}/${name}`;
    byWorkspace.set(workspace, [...(byWorkspace.get(workspace) ?? []), file]);
  }
  return [...byWorkspace].map(
    ([workspace, list]) =>
      `pnpm --dir ${workspace} exec eslint --fix --no-warn-ignored --max-warnings 0 ${list
        .map((file) => JSON.stringify(file))
        .join(" ")}`,
  );
}

/** @type {import("lint-staged").Configuration} */
const config = {
  "*": "prettier --write --ignore-unknown",
  "{apps,packages}/*/**/*.{ts,tsx,js,mjs,cjs}": eslint,
};

export default config;
