import { err, ok, type Result } from "@devkit/core";

export interface AcceptedFiles {
  /** Names the kind in messages, e.g. `JSON`. */
  label: string;
  /** With the dot, lower case: `.json`. */
  extensions: readonly string[];
  /** MIME types; `text/*` style wildcards work. */
  mimeTypes: readonly string[];
}

export const TEXT_FILES: AcceptedFiles = {
  label: "text",
  extensions: [".txt", ".md", ".log", ".csv"],
  mimeTypes: ["text/*"],
};

export const JSON_FILES: AcceptedFiles = {
  label: "JSON",
  extensions: [".json"],
  mimeTypes: ["application/json"],
};

/** Largest file the tools open. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Value for `<input type="file" accept>`. */
export function acceptAttribute({ extensions, mimeTypes }: AcceptedFiles): string {
  return [...extensions, ...mimeTypes].join(",");
}

export function isAccepted(file: File, { extensions, mimeTypes }: AcceptedFiles): boolean {
  const name = file.name.toLowerCase();
  // Browsers leave `type` empty for many extensions, so either one is enough.
  return (
    extensions.some((extension) => name.endsWith(extension)) ||
    mimeTypes.some((type) =>
      type.endsWith("/*") ? file.type.startsWith(type.slice(0, -1)) : file.type === type,
    )
  );
}

/** Reads an accepted UTF-8 text file. The file never leaves the browser. */
export async function readTextFile(file: File, accepted: AcceptedFiles): Promise<Result<string>> {
  if (!isAccepted(file, accepted)) {
    return err({
      code: "file-type",
      message: `“${file.name}” is not a ${accepted.label} file.`,
      hint: `Supported: ${accepted.extensions.join(", ")}`,
    });
  }
  if (file.size > MAX_FILE_BYTES) {
    return err({
      code: "file-size",
      message: `“${file.name}” is too large.`,
      hint: `The limit is ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
    });
  }
  try {
    // `fatal` rejects binary files instead of showing garbage. Also strips a BOM.
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    return ok(text);
  } catch {
    return err({
      code: "file-read",
      message: `“${file.name}” can’t be read as text.`,
      hint: "Save it with UTF-8 encoding and try again.",
    });
  }
}

/** Saves text as a file. */
export function downloadText(text: string, filename: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Some browsers start the download after the click handler returns.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
