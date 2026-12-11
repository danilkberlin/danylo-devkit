import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Id of the `<main>` element in the root layout. Long, so that no docs heading gets the same one. */
export const CONTENT_ID = "main-content";

/** First link on every page, visible only while focused: jumps past the navigation. */
export function SkipLink() {
  const t = useTranslations("nav");

  return (
    <Button
      asChild
      className="fixed top-3 left-4 z-50 not-focus:pointer-events-none not-focus:opacity-0"
    >
      <a href={`#${CONTENT_ID}`}>{t("skipToContent")}</a>
    </Button>
  );
}
