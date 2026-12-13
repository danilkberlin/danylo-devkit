import type { EditorMark } from "@devkit/editor";
import type { Change, ChangeType } from "@devkit/tools-json";

export type Side = "left" | "right";

const MARK_CLASSES: Record<ChangeType, string> = {
  added: "bg-success/15",
  removed: "bg-destructive/15",
  changed: "bg-warning/15",
  "type-changed": "bg-warning/15",
  moved: "bg-info/15",
};

/**
 * The part of a text that a change is about: the value, with its key when only this text has
 * it. An empty part where the value is missing.
 */
export function changedPart(
  { left, right, gap }: Change,
  side: Side,
): { from: number; to: number } {
  const place = side === "left" ? left : right;
  if (!place) return { from: gap ?? 0, to: gap ?? 0 };
  const withKey = gap !== null && place.key !== -1;
  return { from: withKey ? place.key : place.start, to: place.end };
}

/** Colors the changes in one of the texts. */
export function markChanges(changes: readonly Change[], side: Side): EditorMark[] {
  return changes
    .filter((change) => change[side])
    .map((change) => ({ ...changedPart(change, side), className: MARK_CLASSES[change.type] }));
}
