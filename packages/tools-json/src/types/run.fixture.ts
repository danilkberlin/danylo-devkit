import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Set in CI, so that a missing program fails there instead of skipping the test. */
const REQUIRED = process.env.REQUIRE_COMPILERS === "1";

function run(command: string, args: readonly string[], input?: string) {
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    input,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return { ok: status === 0, output: `${error?.message ?? ""}${stdout}${stderr}` };
}

const has = (command: string, ...args: string[]) => REQUIRED || run(command, args).ok;

export const HAS_PYTHON = has("python3", "--version");
export const HAS_PYDANTIC = has("python3", "-c", "import pydantic");
export const HAS_PHP = has("php", "--version");

/** Runs a compiler on all sources at once. Returns what it says, or nothing if all are valid. */
function compile(extension: string, sources: readonly string[], command: string, args: string[]) {
  const directory = mkdtempSync(join(tmpdir(), "devkit-types-"));
  try {
    const files = sources.map((source, i) => {
      const file = join(directory, `generated_${i}.${extension}`);
      writeFileSync(file, source);
      return file;
    });
    const { ok, output } = run(command, [...args, ...files]);
    return ok ? "" : output;
  } finally {
    rmSync(directory, { recursive: true });
  }
}

export const compilePython = (sources: readonly string[]) =>
  compile("py", sources, "python3", ["-m", "py_compile"]);

/** `php -l` with several files needs PHP 8.3. */
export const compilePhp = (sources: readonly string[]) => compile("php", sources, "php", ["-l"]);

/** Runs PHP code. Finds class names that PHP has already, which `php -l` accepts. */
export const runPhp = (source: string) => {
  const { ok, output } = run("php", ["-d", "display_errors=1"], source);
  return ok ? output : output || "failed";
};

// Reads the samples with the generated models, and writes them as JSON again.
const READ_SAMPLES = `
import json, sys, types, warnings
warnings.simplefilter("error")
for code, samples in json.load(sys.stdin):
    try:
        # Pydantic looks for the module of a generic model.
        module = sys.modules["generated"] = types.ModuleType("generated")
        exec(code, module.__dict__)
        for sample in samples:
            model = module.Root.model_validate_json(sample)
            result = json.loads(model.model_dump_json(by_alias=True, exclude_unset=True))
            if result != json.loads(sample):
                print("CHANGED", sample, "TO", json.dumps(result), code, sep="\\n")
    except Exception as error:
        print("FAILED", type(error).__name__, error, samples, code, sep="\\n")
`;

/** What Pydantic can't read with its generated code, or changes. */
export const readWithPydantic = (cases: readonly (readonly [code: string, samples: string[]])[]) =>
  run("python3", ["-c", READ_SAMPLES], JSON.stringify(cases)).output;
