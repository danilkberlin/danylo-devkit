import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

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
export const HAS_JAVA = has("javac", "-version");
/** Jars of Jackson: annotations, core and databind. */
const JACKSON = process.env.JACKSON_CLASSPATH ?? "";
export const HAS_JACKSON = REQUIRED || (HAS_JAVA && JACKSON !== "");

/** Runs something with a directory that is deleted afterwards. */
function inDirectory<T>(work: (directory: string) => T): T {
  const directory = mkdtempSync(join(tmpdir(), "devkit-types-"));
  try {
    return work(directory);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

/** Runs a compiler on all sources at once. Returns what it says, or nothing if all are valid. */
const compile = (extension: string, sources: readonly string[], command: string, args: string[]) =>
  inDirectory((directory) => {
    const files = sources.map((source, i) => {
      const file = join(directory, `generated_${i}.${extension}`);
      writeFileSync(file, source);
      return file;
    });
    const { ok, output } = run(command, [...args, ...files]);
    return ok ? "" : output;
  });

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

// Reads the samples with the generated types, and writes them as JSON again. Java can't tell
// missing and null apart, so properties with null are left out of the comparison.
const JAVA_READER = `
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.io.File;

public class Reader {
    static boolean same(JsonNode a, JsonNode b) {
        if (a.isNumber() && b.isNumber()) return a.doubleValue() == b.doubleValue();
        if (a.isArray() && b.isArray()) {
            if (a.size() != b.size()) return false;
            for (int i = 0; i < a.size(); i++) if (!same(a.get(i), b.get(i))) return false;
            return true;
        }
        if (a.isObject() && b.isObject()) return covers(a, b) && covers(b, a);
        return a.equals(b);
    }

    static boolean covers(JsonNode a, JsonNode b) {
        var names = a.fieldNames();
        while (names.hasNext()) {
            String name = names.next();
            if (a.get(name).isNull() ? b.hasNonNull(name) : !b.has(name) || !same(a.get(name), b.get(name))) return false;
        }
        return true;
    }

    public static void main(String[] args) throws Exception {
        ObjectMapper mapper = new ObjectMapper().disable(SerializationFeature.FAIL_ON_EMPTY_BEANS);
        JsonNode cases = mapper.readTree(new File(args[0]));
        for (int i = 0; i < cases.size(); i++) {
            for (JsonNode sample : cases.get(i)) {
                try {
                    Object value = mapper.readValue(sample.asText(), Class.forName("generated" + i + ".Root"));
                    String written = mapper.writeValueAsString(value);
                    if (!same(mapper.readTree(sample.asText()), mapper.readTree(written))) {
                        System.out.println("CHANGED " + sample.asText() + " TO " + written);
                    }
                } catch (Exception error) {
                    System.out.println("FAILED " + sample.asText() + " " + error);
                }
            }
        }
    }
}
`;

/**
 * Compiles files with the type `Root`, each in a package of its own, and reads the samples
 * of each with Jackson. Returns what doesn't compile, can't be read or changes.
 */
export const runJava = (cases: readonly (readonly [code: string, samples: string[]])[]) =>
  inDirectory((directory) => {
    const files = cases.map(([code], i) => {
      const folder = join(directory, `generated${i}`);
      mkdirSync(folder);
      writeFileSync(join(folder, "Root.java"), `package generated${i};\n${code}`);
      return join(folder, "Root.java");
    });
    const reads = cases.some(([, samples]) => samples.length > 0);
    if (reads) {
      files.push(join(directory, "Reader.java"));
      writeFileSync(join(directory, "Reader.java"), JAVA_READER);
    }
    const classes = join(directory, "classes");
    const path = JACKSON ? `${classes}${delimiter}${JACKSON}` : classes;
    const options = ["-encoding", "UTF-8", "--release", "17", "-Xmaxerrs", "20"];
    const compiled = run("javac", [...options, "-cp", path, "-d", classes, ...files]);
    if (!compiled.ok) return compiled.output;
    if (!reads) return "";
    const samples = join(directory, "samples.json");
    writeFileSync(samples, JSON.stringify(cases.map(([, texts]) => texts)));
    return run("java", ["-cp", path, "Reader", samples]).output;
  });
