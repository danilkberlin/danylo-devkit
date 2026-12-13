import { FileIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useFileSize } from "@/hooks/use-file-size";

/** The file that a tool works on, in place of the text input. */
export function FileCard({ file, onClose }: { file: File; onClose: () => void }) {
  const t = useTranslations("files");
  const size = useFileSize();

  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
      <FileIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{file.name}</p>
        <p className="text-sm text-muted-foreground">{size(file.size)}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label={t("close")} onClick={onClose}>
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  );
}
