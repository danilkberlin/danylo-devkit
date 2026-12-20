import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Set in CI, so that a missing program fails there instead of skipping the test. */
const REQUIRED = process.env.REQUIRE_COMPILERS === "1";

function run(command: string, args: readonly string[]) {
  const { status, stdout, stderr, error } = spawnSync(command, args, { encoding: "utf8" });
  return { ok: status === 0, output: `${error?.message ?? ""}${stdout}${stderr}` };
}

const has = (command: string, ...args: string[]) => REQUIRED || run(command, args).ok;

export const HAS_PYTHON = has("python3", "--version");
export const HAS_PHP = has("php", "--version");

/** Checks the syntax of each source with a program. Returns what it says, or nothing if all are valid. */
export function check(
  extension: string,
  sources: readonly string[],
  command: string,
  args: readonly string[],
  oneByOne = false,
): string {
  const directory = mkdtempSync(join(tmpdir(), "devkit-http-"));
  try {
    const files = sources.map((source, i) => {
      const file = join(directory, `generated_${i}.${extension}`);
      writeFileSync(file, source);
      return file;
    });
    const runs = oneByOne ? files.map((file) => [file]) : [files];
    return runs
      .map((group) => run(command, [...args, ...group]))
      .filter(({ ok }) => !ok)
      .map(({ output }) => output)
      .join("\n");
  } finally {
    rmSync(directory, { recursive: true });
  }
}

/** Node checks one module at a time. Top-level `await` needs a module. */
export const checkJavaScript = (sources: readonly string[]) =>
  check("mjs", sources, process.execPath, ["--check"], true);
export const checkPython = (sources: readonly string[]) =>
  check("py", sources, "python3", ["-m", "py_compile"]);
/** `php -l` with several files needs PHP 8.3. */
export const checkPhp = (sources: readonly string[]) => check("php", sources, "php", ["-l"]);

/** What a program prints for code on its standard input. */
export function output(command: string, args: readonly string[], code: string): string {
  const { stdout, stderr, status } = spawnSync(command, args, { input: code, encoding: "utf8" });
  return status === 0 ? stdout : `FAILED ${stderr}`;
}
