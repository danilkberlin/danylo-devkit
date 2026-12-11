"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { type AcceptedFiles, MAX_FILE_BYTES, readTextFile } from "@/lib/files";

/** Reads a file and passes on its text; explains in a toast why a file can't be used. */
export function useTextFile(
  accept: AcceptedFiles,
  onText: (text: string, filename: string) => void,
): (file: File) => Promise<void> {
  const t = useTranslations("files");

  return async (file) => {
    const result = await readTextFile(file, accept);
    if (result.ok) {
      onText(result.text, file.name);
      return;
    }
    const hints = {
      type: t("typeHint", { extensions: accept.extensions.join(", ") }),
      size: t("sizeHint", { megabytes: MAX_FILE_BYTES / 1024 / 1024 }),
      encoding: t("encodingHint"),
    };
    toast.error(t(result.problem, { filename: file.name }), {
      description: hints[result.problem],
    });
  };
}
