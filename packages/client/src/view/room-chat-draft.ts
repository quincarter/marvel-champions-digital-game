/**
 * The line typed into the table's chat and not sent yet, kept for the session so closing the chat or popping it out does
 * not lose it. One room's only: another room's is forgotten.
 */
let kept = { roomId: "", text: "" };
const listeners = new Set<() => void>();

export function keepChatDraft(roomId: string | null, text: string): void {
  if (!roomId) return;
  kept = { roomId, text };
  for (const listener of [...listeners]) listener();
}

/** Calls `listener` whenever the kept line changes. Returns the unsubscribe. */
export function onChatDraft(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const keptChatDraft = (roomId: string | null): string => (roomId && kept.roomId === roomId ? kept.text : "");
