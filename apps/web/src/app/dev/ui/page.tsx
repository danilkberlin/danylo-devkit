import type { Metadata } from "next";

import { Showcase } from "./showcase";

/** Internal page: not linked from the site, and must stay out of the sitemap (DK-035). */
export const metadata: Metadata = {
  title: "UI kit · Danylo DevKit",
  robots: { index: false, follow: false },
};

export default function UiKitPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10">
      <Showcase />
    </main>
  );
}
