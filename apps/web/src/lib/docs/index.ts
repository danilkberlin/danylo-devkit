import { join } from "node:path";

import { cache } from "react";

import { flattenDocs, readDocs } from "./source";

/** The docs in `content/docs`. Server components only: they are read while building. */
export const getDocs = cache(() => readDocs(join(process.cwd(), "content/docs")));

export const getDocPages = cache(() => flattenDocs(getDocs()));
