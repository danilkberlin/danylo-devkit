"use client";

import { type ReactNode, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { bugReportUrl } from "@/lib/issue-url";
import type { ToolManifest } from "@/registry/manifest";

const subscribe = () => () => undefined;

interface ReportBugLinkProps {
  /** The tool the report is about, if any. */
  tool?: Pick<ToolManifest, "id" | "name"> | undefined;
  children: ReactNode;
}

/** Opens the bug form on GitHub, filled in with the tool, the version and the browser. */
export function ReportBugLink({ tool, children }: ReportBugLinkProps) {
  // The static HTML can't know the browser.
  const userAgent = useSyncExternalStore(
    subscribe,
    () => navigator.userAgent,
    () => "",
  );

  return (
    <Button variant="outline" asChild>
      <a href={bugReportUrl(tool, userAgent)}>{children}</a>
    </Button>
  );
}
