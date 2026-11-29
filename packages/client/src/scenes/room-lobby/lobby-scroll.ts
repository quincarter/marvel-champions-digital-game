/**
 * Where a lobby tab's list was left, and whether the Chat tab comes back to it, in one place. The page draws one tab at a
 * time, so a tab's list is rebuilt when it returns; `mc-chat-lines` scrolls its own fresh list to the newest line, and this
 * policy decides whether that stands. The Chat tab left at the end (reading along) returns at the end, whatever arrived
 * meanwhile; left higher up (reading back) it returns to where it was, and a message that arrived does not move it. Seats
 * and Settings always return to their offset.
 */
export type LobbyTab = "seats" | "settings" | "chat";

export interface LobbyTabPlace {
  readonly top: number;
  /** The list was scrolled to its end when the tab was left. */
  readonly atEnd: boolean;
}

/** How near the end counts as at the end (px). */
const END_SLACK = 4;

export const placeOf = (list: Pick<HTMLElement, "scrollTop" | "clientHeight" | "scrollHeight">): LobbyTabPlace => ({
  top: list.scrollTop,
  atEnd: list.scrollTop + list.clientHeight >= list.scrollHeight - END_SLACK,
});

/** The offset to put a returning tab's list at, or null to leave it as its own component drew it (the Chat's end). */
export function restoreTop(tab: LobbyTab, place: LobbyTabPlace | undefined): number | null {
  if (!place) return null;
  return tab === "chat" && place.atEnd ? null : place.top;
}
