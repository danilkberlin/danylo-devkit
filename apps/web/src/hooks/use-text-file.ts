"use client";

import { toast } from "sonner";

import { type AcceptedFiles, readTextFile } from "@/lib/files";

/** Reads a file and passes on its text; explains in a toast why a file can't be used. */
export function useTextFile(
  accept: AcceptedFiles,
  onText: (text: string, filename: string) => void,
): (file: File) => Promise<void> {
  return async (file) => {
    const result = await readTextFile(file, accept);
    if (result.ok) onText(result.value, file.name);
    else toast.error(result.error.message, { description: result.error.hint });
  };
}
