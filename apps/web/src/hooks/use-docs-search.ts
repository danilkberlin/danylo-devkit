"use client";

import { useEffect, useState } from "react";

import { type DocsSearch, loadDocsSearch } from "@/lib/docs/search";

/** The search over the docs, loaded when the component appears. */
export function useDocsSearch(): DocsSearch | "loading" | "failed" {
  // An object, because React would call a function.
  const [state, setState] = useState<{ search: DocsSearch | "loading" | "failed" }>({
    search: "loading",
  });

  useEffect(() => {
    let current = true;
    const update = (search: DocsSearch | "failed") => {
      if (current) setState({ search });
    };
    loadDocsSearch().then(update, () => {
      update("failed");
    });
    return () => {
      current = false;
    };
  }, []);

  return state.search;
}
