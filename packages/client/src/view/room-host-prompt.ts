/**
 * The host notice (#884) as the board's room prompt reads it: one line, an optional detail line, and the buttons this
 * device may press. The words and rules are `view/host-notice-model.ts` (which reads `view/host-handover-model.ts`); this
 * module is only the small host-free slot between them, so the board can show the prompt without importing either: the
 * board draws what is in the slot, and `scenes/room-host-feed.ts`, loaded only for a live room that offers succession,
 * fills it. Single player and offline play never load the feed, so their slot stays empty.
 */

/** What the notice says and what its buttons send (the slot and generation they name). */
export interface HostPromptEntry {
  readonly kind: "vacant" | "finding" | "handing-over" | "offer" | "changed";
  readonly text: string;
  readonly detail: string | null;
  /** "Host this game": this device may claim the vacant slot now. */
  readonly claim: { readonly slot: string; readonly gen: number } | null;
  /** "Decline": an offer to this device is open. */
  readonly decline: { readonly slot: string; readonly gen: number } | null;
}

let current: HostPromptEntry | null = null;
const listeners = new Set<() => void>();

const keyOf = (entry: HostPromptEntry | null): string => (entry ? JSON.stringify(entry) : "");

export const hostPromptEntry = (): HostPromptEntry | null => current;

/** Replaces the entry; listeners hear only a real change. */
export function setHostPromptEntry(entry: HostPromptEntry | null): void {
  if (keyOf(entry) === keyOf(current)) return;
  current = entry;
  for (const listener of [...listeners]) listener();
}

/** Calls `listener` whenever the entry changes; returns what stops it. */
export function onHostPromptEntry(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
