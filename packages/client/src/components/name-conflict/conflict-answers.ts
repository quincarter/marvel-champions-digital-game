import type { McAnswerChip } from "@mc/ui";
import type { ConflictRowModel } from "./name-conflict.types.js";

/**
 * The two answers of a clash as `mc-answer-row` chips: Replace (red; a hero's own card that cannot be swapped has none) and
 * Keep as a resource (chosen once kept). Each carries the typed `mc-name-conflict` action the sheet relay raises.
 */
export function conflictAnswers(row: ConflictRowModel): McAnswerChip[] {
  const keep: McAnswerChip = {
    stop: `keep:${row.index}`,
    label: row.keepLabel,
    action: { type: "keep", index: row.index },
    selected: row.status === "kept",
  };
  if (!row.canReplace) return [keep];
  return [
    {
      stop: `replace:${row.index}`,
      label: row.replaceLabel,
      action: { type: "replace", index: row.index },
      tone: "alert",
    },
    keep,
  ];
}
