import type { MomentInput } from "./moment.js";

/** Where the won game of this node sits in the run's history, and its entry; null when it was not won. */
export function winningEntryOf({ record, nodeId }: MomentInput) {
  const at = record.history.map((entry) => entry.nodeId === nodeId && entry.outcome === "won").lastIndexOf(true);
  const entry = record.history[at];
  return entry ? { at, entry } : null;
}
