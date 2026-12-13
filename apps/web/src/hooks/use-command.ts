"use client";

import { useEffect, useEffectEvent } from "react";

import { type Command, registerCommand } from "@/lib/commands";

/** Adds an action to the command palette while the component is mounted. */
export function useCommand({ id, label, keywords, run }: Command): void {
  const runLatest = useEffectEvent(run);
  // A string, so that a new but equal array doesn't register the command again.
  const terms = keywords?.join("\n") ?? "";

  useEffect(
    () =>
      registerCommand({
        id,
        label,
        keywords: terms.split("\n"),
        run: () => {
          runLatest();
        },
      }),
    [id, label, terms],
  );
}
