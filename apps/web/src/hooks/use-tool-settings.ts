"use client";

import { useSyncExternalStore } from "react";

import type { SettingsStore } from "@/lib/tool-settings";

/** A tool's saved settings. Change them with `store.set`. */
export function useToolSettings<T extends object>(store: SettingsStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, () => store.defaults);
}
