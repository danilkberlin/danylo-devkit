"use client";

import { useTranslations } from "next-intl";

import { Editor } from "@devkit/editor";
import { toDataUrl } from "@devkit/tools-utils";

import { useFileSize } from "@/hooks/use-file-size";

import { MAX_WRAPPED_LENGTH } from "./settings";

interface DecodedViewProps {
  decoded: {
    bytes: Uint8Array;
    /** `null` when the bytes aren't text. */
    text: string | null;
    mimeType?: string;
    isImage: boolean;
  } | null;
}

/** Decoded text, the preview of an image, or a note that the content is a file. */
export function DecodedView({ decoded }: DecodedViewProps) {
  const t = useTranslations("base64");
  const size = useFileSize();

  if (!decoded) {
    return (
      <div className="rounded-lg border p-4 md:h-full">
        <p className="text-muted-foreground">{t("decodeEmpty")}</p>
      </div>
    );
  }
  const { bytes, text, mimeType, isImage } = decoded;

  return (
    <div className="flex flex-col gap-3 md:h-full">
      <p className="text-sm text-muted-foreground">
        {t("about", {
          type: mimeType ?? t(text === null ? "unknownType" : "plainText"),
          size: size(bytes.length),
        })}
      </p>
      {isImage && (
        <div className="flex min-h-32 flex-1 items-center justify-center overflow-hidden rounded-lg border bg-muted p-4">
          {/* An <img> never runs scripts of an SVG. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={toDataUrl(bytes, mimeType ?? "")}
            alt={t("preview")}
            className="max-h-64 max-w-full object-contain md:max-h-full"
          />
        </div>
      )}
      {text !== null && (
        <Editor
          aria-label={t("textLabel")}
          value={text}
          readOnly
          wrap={text.length <= MAX_WRAPPED_LENGTH}
          className="h-72 min-h-0 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-auto md:flex-1"
        />
      )}
      {text === null && !isImage && <p className="rounded-lg border p-4">{t("binary")}</p>}
    </div>
  );
}
