"use client";

import {
  CopyIcon,
  DownloadIcon,
  FlaskConicalIcon,
  FolderOpenIcon,
  type LucideIcon,
  RotateCcwIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useTextFile } from "@/hooks/use-text-file";
import { acceptAttribute, type AcceptedFiles, downloadFile } from "@/lib/files";

type ActionProps = Omit<ComponentProps<typeof Button>, "onClick" | "children" | "asChild">;

function ActionButton({
  Icon,
  label,
  ...props
}: ComponentProps<typeof Button> & { Icon: LucideIcon; label: string }) {
  return (
    <Button type="button" variant="outline" {...props}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {label}
    </Button>
  );
}

/** Copies text and confirms with a toast. Disabled when there is nothing to copy. */
export function CopyButton({
  text,
  label,
  ...props
}: ActionProps & {
  /** A function, if the text takes time to create. */
  text: string | (() => string);
  /** "Copy" by default. */
  label?: string;
}) {
  const t = useTranslations("actions");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === "string" ? text : text());
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"), {
        description: t("copyFailedHint"),
      });
    }
  };

  return (
    <ActionButton
      Icon={CopyIcon}
      label={label ?? t("copy")}
      disabled={text === ""}
      onClick={() => void copy()}
      {...props}
    />
  );
}

interface DownloadButtonProps extends ActionProps {
  /** Bytes, if the file isn't text. */
  text: string | Uint8Array<ArrayBuffer>;
  /** With extension, e.g. `formatted.json`. */
  filename: string;
  mimeType?: string;
}

/** Saves a result as a file. Disabled when there is nothing to save. */
export function DownloadButton({
  text,
  filename,
  mimeType = "text/plain",
  ...props
}: DownloadButtonProps) {
  const t = useTranslations("actions");

  return (
    <ActionButton
      Icon={DownloadIcon}
      label={t("download")}
      disabled={text.length === 0}
      onClick={() => {
        downloadFile(text, filename, mimeType);
        toast.success(t("downloaded", { filename }));
      }}
      {...props}
    />
  );
}

/** Opens any file from disk. `UploadButton` is the one for text. */
export function OpenFileButton({
  accept,
  onFile,
  label,
  ...props
}: ActionProps & {
  /** Like the attribute of `<input type="file">`; every file by default. */
  accept?: string;
  onFile: (file: File) => void;
  /** "Open file" by default. */
  label?: string;
}) {
  const t = useTranslations("actions");
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <ActionButton
        Icon={FolderOpenIcon}
        label={label ?? t("openFile")}
        onClick={() => {
          inputRef.current?.click();
        }}
        {...props}
      />
      <input
        ref={inputRef}
        type="file"
        hidden
        data-testid="file-input"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Choosing the same file again should work too.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** Opens a text file from disk. */
export function UploadButton({
  accept,
  onText,
  ...props
}: ActionProps & {
  accept: AcceptedFiles;
  onText: (text: string, filename: string) => void;
}) {
  const openFile = useTextFile(accept, onText);

  return (
    <OpenFileButton
      accept={acceptAttribute(accept)}
      onFile={(file) => void openFile(file)}
      {...props}
    />
  );
}

export function SampleButton({ onLoad, ...props }: ActionProps & { onLoad: () => void }) {
  const t = useTranslations("actions");

  return (
    <ActionButton Icon={FlaskConicalIcon} label={t("loadSample")} onClick={onLoad} {...props} />
  );
}

export function ResetButton({ onReset, ...props }: ActionProps & { onReset: () => void }) {
  const t = useTranslations("actions");

  return (
    <ActionButton
      Icon={RotateCcwIcon}
      label={t("reset")}
      variant="ghost"
      onClick={onReset}
      {...props}
    />
  );
}
