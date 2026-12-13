"use client";

import { useEffect } from "react";

import { addRecent } from "@/lib/tool-lists";

/** Puts the tool first in the recently used tools. Renders nothing. */
export function RecordVisit({ toolId }: { toolId: string }) {
  useEffect(() => {
    addRecent(toolId);
  }, [toolId]);

  return null;
}
