import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
export const HAS_GO = has("go", "version");
export const HAS_JAVA = has("javac", "-version");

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

/** Runs something with a directory that is deleted afterwards. */
function inDirectory(work: (directory: string) => string): string {
  const directory = mkdtempSync(join(tmpdir(), "devkit-http-"));
  try {
    return work(directory);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

/** Runs `go vet` on each program, and `gofmt -l`, which names files that it would change. */
export const vetGo = (sources: readonly string[]) =>
  inDirectory((directory) => {
    const files = sources.map((source, i) => {
      const folder = join(directory, `program${i}`);
      mkdirSync(folder);
      writeFileSync(join(folder, "main.go"), source);
      return join(folder, "main.go");
    });
    const env = { ...process.env, GOFLAGS: "-mod=mod", GO111MODULE: "off" };
    const problems = files.map((file) => {
      const vet = spawnSync("go", ["vet", file], { encoding: "utf8", env });
      return vet.status === 0 ? "" : `${vet.stdout}${vet.stderr}`;
    });
    const format = run("gofmt", ["-l", ...files]);
    if (format.output.trim() !== "") problems.push(`gofmt would change:\n${format.output}`);
    return problems.filter(Boolean).join("\n");
  });

/** Compiles each class \`Main\` for Java 11. */
export const compileJava = (sources: readonly string[]) =>
  inDirectory((directory) => {
    const files = sources.map((source, i) => {
      const folder = join(directory, `program${i}`);
      mkdirSync(folder);
      writeFileSync(join(folder, "Main.java"), source);
      return join(folder, "Main.java");
    });
    return files
      .map((file) =>
        run("javac", [
          "-encoding",
          "UTF-8",
          "--release",
          "11",
          "-d",
          join(file, "..", "classes"),
          file,
        ]),
      )
      .filter(({ ok }) => !ok)
      .map(({ output }) => output)
      .join("\n");
  });

/** What a Go program prints. */
export const runGo = (source: string) =>
  inDirectory((directory) => {
    writeFileSync(join(directory, "main.go"), source);
    return output("go", ["run", join(directory, "main.go")], "");
  });

/** What a Java program in one file prints, run from its source. */
export const runJava = (source: string) =>
  inDirectory((directory) => {
    writeFileSync(join(directory, "Main.java"), source);
    return output("java", ["-Dfile.encoding=UTF-8", join(directory, "Main.java")], "");
  });
