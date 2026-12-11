"use client";

import { useTranslations } from "next-intl";
import { type DragEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";

import { useTextFile } from "@/hooks/use-text-file";
import type { AcceptedFiles } from "@/lib/files";
import { cn } from "@/lib/utils";

interface FileDropZoneProps {
  accept: AcceptedFiles;
  onText: (text: string, filename: string) => void;
  children: ReactNode;
  className?: string;
}

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * Opens a text file dropped anywhere on its content. Pair it with `UploadButton`, which
 * does the same for keyboard and touch. Dragging text still works as usual.
 */
export function FileDropZone({ accept, onText, children, className }: FileDropZoneProps) {
  const t = useTranslations("files");
  const [over, setOver] = useState(false);
  const openFile = useTextFile(accept, onText);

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
        else if (file) void openFile(file);
      }}
    >
      {children}
      {over && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-ring bg-background/90 font-medium">
          {t("drop", { extensions: accept.extensions.join(", ") })}
        </div>
      )}
    </div>
  );
}
