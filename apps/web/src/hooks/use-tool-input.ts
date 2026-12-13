"use client";

import { useState, useSyncExternalStore } from "react";

import {
  forgetInput,
  getSavedInput,
  rememberInput,
  subscribeToSavedInput,
  updateSavedInput,
} from "@/lib/tool-input";

interface ToolInput {
  input: string;
  setInput: (input: string) => void;
  /** Whether the input is saved for the next visit. Off until the user turns it on. */
  remembered: boolean;
  /** Returns false when the browser doesn't allow saving. */
  setRemembered: (remembered: boolean) => boolean;
}

/** The input of a tool. Only for tools rendered in the browser (see `tool-loader.tsx`). */
export function useToolInput(toolId: string): ToolInput {
  const [input, setInput] = useState(() => getSavedInput(toolId) ?? "");
  const remembered = useSyncExternalStore(
    subscribeToSavedInput,
    () => getSavedInput(toolId) !== null,
    () => false,
  );

  return {
    input,
    setInput: (next) => {
      setInput(next);
      updateSavedInput(toolId, next);
    },
    remembered,
    setRemembered: (next) => {
      if (next) return rememberInput(toolId, input);
      forgetInput(toolId);
      return true;
    },
  };
}
