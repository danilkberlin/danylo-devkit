"use client";

import { useTranslations } from "next-intl";
import { type DragEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";

import { useTextFile } from "@/hooks/use-text-file";
import type { AcceptedFiles } from "@/lib/files";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  onFile: (file: File) => void;
  /** Shown while a file is over the zone. "Drop a file here" by default. */
  hint?: string;
  children: ReactNode;
  className?: string;
}

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * Takes any file dropped anywhere on its content. Pair it with `OpenFileButton`, which
 * does the same for keyboard and touch. Dragging text still works as usual.
 */
export function DropZone({ onFile, hint, children, className }: DropZoneProps) {
  const t = useTranslations("files");
  const [over, setOver] = useState(false);

  // Capture handlers: the code editor would otherwise insert the file itself.
  return (
    <div
      data-testid="drop-zone"
      className={cn("relative", className)}
      onDragOverCapture={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeaveCapture={(event) => {
        // Also fires when moving between children.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDropCapture={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        setOver(false);
        const [file, ...others] = event.dataTransfer.files;
        if (others.length > 0) toast.error(t("oneAtATime"));
        else if (file) onFile(file);
      }}
    >
      {children}
      {over && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-ring bg-background/90 font-medium">
          {hint ?? t("dropAny")}
        </div>
      )}
    </div>
  );
}

/** A `DropZone` for text files. Pair it with `UploadButton`. */
export function FileDropZone({
  accept,
  onText,
  ...props
}: Omit<DropZoneProps, "onFile" | "hint"> & {
  accept: AcceptedFiles;
  onText: (text: string, filename: string) => void;
}) {
  const t = useTranslations("files");
  const openFile = useTextFile(accept, onText);

  return (
    <DropZone
      hint={t("drop", { extensions: accept.extensions.join(", ") })}
      onFile={(file) => void openFile(file)}
      {...props}
    />
  );
}
