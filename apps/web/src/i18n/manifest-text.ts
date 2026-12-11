import { useMessages } from "next-intl";

type Kind = "tools" | "categories";

interface Text {
  name: string;
  description: string;
}

/**
 * Name and description of a tool or category in the current language. The English text
 * is in the manifest. Translations are optional, in the catalog of the other language:
 * `manifests.tools.<id>` or `manifests.categories.<slug>`; English is the fallback.
 */
export function useManifestText(kind: Kind, id: string, english: Text): Text {
  return manifestText(useMessages(), kind, id, english);
}

/** For `generateMetadata`, with the result of `getMessages()`. */
export function manifestText(messages: object, kind: Kind, id: string, english: Text): Text {
  const { manifests } = messages as {
    manifests?: Partial<Record<Kind, Record<string, Partial<Text>>>>;
  };
  return {
    name: manifests?.[kind]?.[id]?.name ?? english.name,
    description: manifests?.[kind]?.[id]?.description ?? english.description,
  };
}
