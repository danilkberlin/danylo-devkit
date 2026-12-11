import { join } from "node:path";

import { cache } from "react";

import { tools } from "@/registry/tools";

import { flattenDocs, readDocs } from "./source";
import { checkToolDocs } from "./tool-docs";

/**
 * The docs in `content/docs`. Server components only: they are read while building. Any
 * problem, also a tool without complete docs, fails the build.
 */
export const getDocs = cache(() => {
  const docs = readDocs(join(process.cwd(), "content/docs"));
  checkToolDocs(flattenDocs(docs), tools);
  return docs;
});

export const getDocPages = cache(() => flattenDocs(getDocs()));
