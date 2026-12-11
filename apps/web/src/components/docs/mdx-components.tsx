import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import type { ComponentProps } from "react";

import { Callout } from "@/components/docs/callout";
import { CopyButton } from "@/components/tool/actions/buttons";

/** Highlighted code. `data-code` is its plain text, set in `lib/docs/compile.ts`. */
function CodeBlock({
  "data-code": code,
  ...props
}: ComponentProps<"pre"> & { "data-code"?: string }) {
  return (
    <div className="code-block">
      <pre {...props} />
      {code && (
        <CopyButton
          text={code}
          size="sm"
          className="absolute top-2 right-2 bg-background hover:bg-muted dark:bg-background dark:hover:bg-muted"
        />
      )}
    </div>
  );
}

function DocLink({ href = "", ...props }: ComponentProps<"a">) {
  // Client-side navigation and the locale prefix for our own pages.
  return href.startsWith("/") ? <Link href={href} {...props} /> : <a href={href} {...props} />;
}

function Table(props: ComponentProps<"table">) {
  return (
    // Focusable, so that the keyboard can scroll a wide table.
    <div tabIndex={0} className="overflow-x-auto">
      <table {...props} />
    </div>
  );
}

/** What MDX files can use without importing it. */
export const mdxComponents: MDXComponents = {
  pre: CodeBlock,
  a: DocLink,
  table: Table,
  Callout,
};
