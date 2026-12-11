"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent } from "react";

import { matchesShortcut, registerShortcut } from "@/lib/shortcuts";

interface UseShortcutOptions {
  key: string;
  mod?: boolean;
  /** Shown in the shortcuts dialog. */
  description: string;
  onTrigger: () => void;
}

/** Page-wide keyboard shortcut while the component is mounted. */
export function useShortcut({ key, mod, description, onTrigger }: UseShortcutOptions): void {
  const trigger = useEffectEvent(onTrigger);

  useEffect(() => {
    const shortcut = { key, mod, description };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!matchesShortcut(event, shortcut)) return;
      // Capture and stop: the code editor has its own meaning for some keys.
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) trigger();
    };
    const unregister = registerShortcut(shortcut);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      unregister();
      window.removeEventListener("keydown", onKeyDown, { capture: true });
    };
  }, [key, mod, description]);
}

/** `Ctrl/Cmd+Enter` runs the tool. */
export function useRunShortcut(onRun: () => void, description?: string): void {
  const t = useTranslations("shortcuts");
  useShortcut({ key: "Enter", mod: true, description: description ?? t("run"), onTrigger: onRun });
}
