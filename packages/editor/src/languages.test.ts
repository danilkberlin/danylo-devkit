import { language } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { expect, it } from "vitest";

import { EDITOR_LANGUAGES, loadLanguage } from "./languages";

it.each(EDITOR_LANGUAGES)("loads %s", async (name) => {
  const state = EditorState.create({ extensions: await loadLanguage(name) });

  expect(state.facet(language) === null).toBe(name === "plain");
});
