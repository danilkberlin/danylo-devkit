"use client";

import { useSyncExternalStore } from "react";

import type { ToolList } from "@/lib/tool-lists";

const NONE: readonly string[] = [];

/** Ids in a saved list. Empty during prerender and hydration, then the saved value. */
export function useToolList(list: ToolList): readonly string[] {
  return useSyncExternalStore(list.subscribe, list.get, () => NONE);
}
