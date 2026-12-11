import type { Metadata } from "next";

import { EditorDemo } from "./editor-demo";

/** Internal page: not linked from the site, and must stay out of the sitemap (DK-035). */
export const metadata: Metadata = {
  title: "Editor · Danylo DevKit",
  robots: { index: false, follow: false },
};

export default function EditorPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Editor</h1>
      <EditorDemo />
    </main>
  );
}
