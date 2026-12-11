"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";

import { loaders } from "@/registry/loaders";

function ToolSkeleton() {
  const t = useTranslations("toolPage");

  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{t("loading")}</span>
      <div className="h-8 w-48 rounded-lg bg-muted motion-safe:animate-pulse" />
      <div className="grid gap-4 md:h-[32rem] md:grid-cols-2">
        <div className="min-h-80 rounded-lg bg-muted motion-safe:animate-pulse" />
        <div className="hidden rounded-lg bg-muted motion-safe:animate-pulse md:block" />
      </div>
    </div>
  );
}

// One lazy component per tool, so a tool's code is a separate chunk that only its page
// loads. Not prerendered: the static HTML has the skeleton in its place.
const components: Readonly<Record<string, ComponentType>> = Object.fromEntries(
  Object.entries(loaders).map(([id, load]) => [
    id,
    dynamic(load, { ssr: false, loading: ToolSkeleton }),
  ]),
);

/** Renders a tool's UI, with a skeleton until its code has loaded. */
export function ToolLoader({ id }: { id: string }) {
  const Tool = components[id];
  return Tool ? <Tool /> : null;
}
