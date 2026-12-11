import type { Extension } from "@codemirror/state";

/** Each language is a separate chunk, loaded when an editor first uses it. */
const LOADERS = {
  plain: () => Promise.resolve([]),
  json: async () => (await import("@codemirror/lang-json")).json(),
  sql: async () => (await import("@codemirror/lang-sql")).sql(),
  javascript: async () => (await import("@codemirror/lang-javascript")).javascript({ jsx: true }),
  typescript: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true }),
  php: async () => (await import("@codemirror/lang-php")).php(),
  python: async () => (await import("@codemirror/lang-python")).python(),
  go: async () => (await import("@codemirror/lang-go")).go(),
  java: async () => (await import("@codemirror/lang-java")).java(),
  yaml: async () => (await import("@codemirror/lang-yaml")).yaml(),
  dotenv: async () => {
    const [{ StreamLanguage }, { properties }] = await Promise.all([
      import("@codemirror/language"),
      import("@codemirror/legacy-modes/mode/properties"),
    ]);
    return StreamLanguage.define(properties);
  },
} satisfies Record<string, () => Promise<Extension>>;

export type EditorLanguage = keyof typeof LOADERS;

export const EDITOR_LANGUAGES = Object.keys(LOADERS) as EditorLanguage[];

export function loadLanguage(language: EditorLanguage): Promise<Extension> {
  return LOADERS[language]();
}
