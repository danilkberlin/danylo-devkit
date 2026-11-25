"use client";

import { useSyncExternalStore } from "react";

import { DEFAULT_THEME, getTheme, setTheme, subscribeToTheme, type Theme } from "@/lib/theme";

const getServerTheme = (): Theme => DEFAULT_THEME;

/**
 * The saved theme preference and a setter. During prerender and hydration it is
 * `system`, then updates to the saved value; <html> itself is already correct
 * from the inline theme script.
 */
export function useTheme(): [theme: Theme, setTheme: (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);
  return [theme, setTheme];
}
