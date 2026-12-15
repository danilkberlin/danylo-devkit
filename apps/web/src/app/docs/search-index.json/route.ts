import { getDocPages } from "@/lib/docs";
import { createDocEntries } from "@/lib/docs/entries";

export const dynamic = "force-static";

/** `/docs/search-index.json`: the text of all docs, see `lib/docs/search.ts`. */
export async function GET() {
  return Response.json(await createDocEntries(getDocPages()));
}
