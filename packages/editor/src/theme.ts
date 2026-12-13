import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

/*
 * Colors are the app's CSS variables (`apps/web/src/styles/tokens.css`), so the editor
 * follows the light/dark theme without knowing about it.
 */

const underline = (color: string) => ({
  backgroundImage: "none",
  textDecoration: `underline wavy var(${color})`,
  textUnderlineOffset: "3px",
});

const chrome = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--foreground)",
    backgroundColor: "var(--background)",
    fontSize: "0.875rem",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-family-mono)", lineHeight: "1.5" },
  ".cm-content": { caretColor: "var(--foreground)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--foreground)" },
  ".cm-gutters": {
    color: "var(--muted-foreground)",
    backgroundColor: "var(--background)",
    borderRight: "1px solid var(--border)",
  },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklch, var(--muted) 50%, transparent)" },
  ".cm-activeLineGutter": { color: "var(--foreground)", backgroundColor: "var(--muted)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "color-mix(in oklch, var(--info) 25%, transparent)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--muted)",
    outline: "1px solid var(--ring)",
  },
  ".cm-revealed": { outline: "2px solid var(--ring)", outlineOffset: "-1px" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  ".cm-foldPlaceholder": {
    color: "var(--muted-foreground)",
    backgroundColor: "var(--muted)",
    border: "none",
    padding: "0 0.25rem",
  },
  ".cm-searchMatch": { backgroundColor: "color-mix(in oklch, var(--warning) 25%, transparent)" },
  ".cm-searchMatch-selected": {
    backgroundColor: "color-mix(in oklch, var(--warning) 45%, transparent)",
  },
  ".cm-panels": {
    color: "var(--popover-foreground)",
    backgroundColor: "var(--popover)",
    borderColor: "var(--border)",
  },
  ".cm-textfield": { backgroundColor: "var(--background)", border: "1px solid var(--input)" },
  ".cm-button": {
    color: "var(--secondary-foreground)",
    backgroundColor: "var(--secondary)",
    backgroundImage: "none",
    border: "1px solid var(--border)",
  },
  ".cm-tooltip": {
    color: "var(--popover-foreground)",
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    overflow: "hidden",
  },
  ".cm-diagnostic-error": { borderLeftColor: "var(--destructive)" },
  ".cm-diagnostic-warning": { borderLeftColor: "var(--warning)" },
  ".cm-diagnostic-info": { borderLeftColor: "var(--info)" },
  ".cm-lintRange-error": underline("--destructive"),
  ".cm-lintRange-warning": underline("--warning"),
  ".cm-lintRange-info": underline("--info"),
  ".cm-lintPoint-error:after": { borderBottomColor: "var(--destructive)" },
  ".cm-lintPoint-warning:after": { borderBottomColor: "var(--warning)" },
  ".cm-lintPoint-info:after": { borderBottomColor: "var(--info)" },
});

const highlighting = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: "var(--syntax-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "var(--syntax-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syntax-number)" },
  { tag: [t.propertyName, t.attributeName, t.definition(t.name)], color: "var(--syntax-property)" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--syntax-type)" },
  { tag: t.comment, color: "var(--muted-foreground)", fontStyle: "italic" },
  { tag: t.invalid, color: "var(--destructive)" },
]);

export const theme = [chrome, syntaxHighlighting(highlighting)];
