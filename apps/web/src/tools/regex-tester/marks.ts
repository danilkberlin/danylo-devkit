import type { EditorMark } from "@devkit/editor";
import type { RegexMatch } from "@devkit/tools-utils";

/** Neighbouring matches have different colors, so that each can be seen. */
const MATCH_CLASSES = ["bg-info/20", "bg-warning/25"] as const;

/** Colors the matches in the text. Empty matches have no mark: there is nothing to color. */
export function markMatches(matches: readonly RegexMatch[]): EditorMark[] {
  return matches.flatMap(({ start, end }, i) =>
    end > start ? [{ from: start, to: end, className: MATCH_CLASSES[i % 2] as string }] : [],
  );
}
