import { useFormatter, useTranslations } from "next-intl";

/** Returns a function that writes a number of bytes for people, e.g. "12.5 MB". */
export function useFileSize(): (bytes: number) => string {
  const t = useTranslations("files");
  const format = useFormatter();

  return (bytes) => {
    if (bytes < 1024) return t("bytes", { count: bytes });
    const unit = bytes < 1024 * 1024 ? "kilobytes" : "megabytes";
    const value = bytes / (unit === "kilobytes" ? 1024 : 1024 * 1024);
    return t(unit, { size: format.number(value, { maximumFractionDigits: 1 }) });
  };
}
