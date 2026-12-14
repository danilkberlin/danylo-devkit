import { useMessages } from "next-intl";

type Kind = "tools" | "categories";

interface Text {
  name: string;
  description: string;
}

/**
 * A tool or category with its texts in the current language. The English texts are in
 * the manifest. Translations are optional, in the catalog of the other language:
 * `manifests.tools.<id>` or `manifests.categories.<slug>`; English is the fallback.
 */
export function useManifestText<T extends Text>(kind: Kind, id: string, english: T): T {
  return manifestText(useMessages(), kind, id, english);
}

/** For `generateMetadata`, with the result of `getMessages()`. */
export function manifestText<T extends Text>(
  messages: object,
  kind: Kind,
  id: string,
  english: T,
): T {
  const { manifests } = messages as {
    manifests?: Partial<Record<Kind, Record<string, Partial<T>>>>;
  };
  return { ...english, ...manifests?.[kind]?.[id] };
}
