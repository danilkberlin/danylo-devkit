"use client";

import { useSyncExternalStore } from "react";

import { isMac } from "@/lib/shortcuts";

const neverChanges = () => () => undefined;

/** Whether to show Mac key names. False during prerender and hydration. */
export function useIsMac(): boolean {
  return useSyncExternalStore(neverChanges, isMac, () => false);
}
