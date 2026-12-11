"use client";

import {
  CopyIcon,
  DownloadIcon,
  FlaskConicalIcon,
  type LucideIcon,
  RotateCcwIcon,
  UploadIcon,
} from "lucide-react";
import { type ComponentProps, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useTextFile } from "@/hooks/use-text-file";
import { acceptAttribute, type AcceptedFiles, downloadText } from "@/lib/files";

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
export function CopyButton({ text, ...props }: ActionProps & { text: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Couldn’t copy", {
        description: "Your browser blocked clipboard access. Select the text and copy it yourself.",
      });
    }
  };

  return (
    <ActionButton
      Icon={CopyIcon}
      label="Copy"
      disabled={text === ""}
      onClick={() => void copy()}
      {...props}
    />
  );
}

interface DownloadButtonProps extends ActionProps {
  text: string;
  /** With extension, e.g. `formatted.json`. */
  filename: string;
  mimeType?: string;
}

/** Saves text as a file. Disabled when there is nothing to save. */
export function DownloadButton({
  text,
  filename,
  mimeType = "text/plain",
  ...props
}: DownloadButtonProps) {
  return (
    <ActionButton
      Icon={DownloadIcon}
      label="Download"
      disabled={text === ""}
      onClick={() => {
        downloadText(text, filename, mimeType);
        toast.success(`Saved as ${filename}`);
      }}
      {...props}
    />
  );
}

interface UploadButtonProps extends ActionProps {
  accept: AcceptedFiles;
  onText: (text: string, filename: string) => void;
}

/** Opens a text file from disk. */
export function UploadButton({ accept, onText, ...props }: UploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const openFile = useTextFile(accept, onText);

  return (
    <>
      <ActionButton
        Icon={UploadIcon}
        label="Upload"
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
        accept={acceptAttribute(accept)}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Choosing the same file again should work too.
          event.target.value = "";
          if (file) void openFile(file);
        }}
      />
    </>
  );
}

export function SampleButton({ onLoad, ...props }: ActionProps & { onLoad: () => void }) {
  return <ActionButton Icon={FlaskConicalIcon} label="Load sample" onClick={onLoad} {...props} />;
}

export function ResetButton({ onReset, ...props }: ActionProps & { onReset: () => void }) {
  return (
    <ActionButton Icon={RotateCcwIcon} label="Reset" variant="ghost" onClick={onReset} {...props} />
  );
}
