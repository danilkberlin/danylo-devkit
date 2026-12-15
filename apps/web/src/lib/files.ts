export interface AcceptedFiles {
  /** With the dot, lower case: `.json`. */
  extensions: readonly string[];
  /** MIME types; `text/*` style wildcards work. */
  mimeTypes: readonly string[];
  /** Other names that are fine, for files whose extension says nothing. */
  names?: RegExp;
}

export const TEXT_FILES: AcceptedFiles = {
  extensions: [".txt", ".md", ".log", ".csv"],
  mimeTypes: ["text/*"],
};

export const JSON_FILES: AcceptedFiles = {
  extensions: [".json"],
  mimeTypes: ["application/json"],
};

export const SQL_FILES: AcceptedFiles = {
  extensions: [".sql"],
  mimeTypes: ["application/sql", "application/x-sql", "text/x-sql"],
};

/** `.env`, also with a suffix or a prefix: `.env.local`, `staging.env`, `env.example`. */
export const ENV_FILES: AcceptedFiles = {
  extensions: [".env"],
  mimeTypes: ["text/plain"],
  names: /^(?:.*\.)?env(?:\.[\w.-]+)?$/i,
};

/** Largest file the tools open. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Value for `<input type="file" accept>`. Empty for any file: it can't describe `names`. */
export function acceptAttribute({ extensions, mimeTypes, names }: AcceptedFiles): string {
  if (names) return "";
  return [...extensions, ...mimeTypes].join(",");
}

export function isAccepted(file: File, { extensions, mimeTypes, names }: AcceptedFiles): boolean {
  const name = file.name.toLowerCase();
  // Browsers leave `type` empty for many extensions, so either one is enough.
  return (
    names?.test(name) === true ||
    extensions.some((extension) => name.endsWith(extension)) ||
    mimeTypes.some((type) =>
      type.endsWith("/*") ? file.type.startsWith(type.slice(0, -1)) : file.type === type,
    )
  );
}

/** Why a file can't be used; `useTextFile` explains it to the user. */
export type FileProblem = "type" | "size" | "encoding";

export type TextFile = { ok: true; text: string } | { ok: false; problem: FileProblem };

/** Reads an accepted UTF-8 text file. The file never leaves the browser. */
export async function readTextFile(file: File, accepted: AcceptedFiles): Promise<TextFile> {
  if (!isAccepted(file, accepted)) return { ok: false, problem: "type" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, problem: "size" };
  try {
    // `fatal` rejects binary files instead of showing garbage. Also strips a BOM.
    const decoder = new TextDecoder("utf-8", { fatal: true });
    return { ok: true, text: decoder.decode(await file.arrayBuffer()) };
  } catch {
    return { ok: false, problem: "encoding" };
  }
}

/** Saves text in UTF-8, or bytes, as a file. */
export function downloadFile(
  content: string | Uint8Array<ArrayBuffer>,
  filename: string,
  mimeType: string,
): void {
  const type = typeof content === "string" ? `${mimeType};charset=utf-8` : mimeType;
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Some browsers start the download after the click handler returns.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
