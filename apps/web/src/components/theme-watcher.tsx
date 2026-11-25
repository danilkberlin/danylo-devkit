"use client";

import { useEffect } from "react";

import { watchTheme } from "@/lib/theme";

/** Follows OS theme changes and changes from other tabs. Mounted once in the root layout. */
export function ThemeWatcher() {
  useEffect(() => watchTheme(), []);
  return null;
}
