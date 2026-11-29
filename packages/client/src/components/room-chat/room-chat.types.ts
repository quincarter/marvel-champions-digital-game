/**
 * The room chat's contract, shared by the lobby's Chat panel and the in-game chat dialog: the one `mc-room-chat` event
 * the compose row raises (composed, bubbling; it is in `GUARDED_EVENTS`). The text itself travels in the text field's own
 * `mc-input`, which the scene keeps as the draft.
 */
export const ROOM_CHAT_EVENT = "mc-room-chat";

/**
 * Send was pressed (`button`), or Enter was typed in the field (`enter`: the field keeps the caret for the next line). `text`
 * is exactly the draft the compose row holds (what the field shows). The row clears it only when the consumer accepts the send
 * (`acceptSend(event)`, once it has really said the line): a send a gate or a guard turns away leaves the draft where it is.
 */
export type RoomChatEvent = { readonly type: "send"; readonly via: "button" | "enter"; readonly text: string };

/** Tells the compose row that raised `event` its send was taken: it empties its draft, once. Call it only when the line was said. */
export function acceptSend(event: Event): void {
  (event.composedPath()[0] as { accepted?: () => void } | undefined)?.accepted?.();
}

export const roomChatEvent = (detail: RoomChatEvent): CustomEvent<RoomChatEvent> =>
  new CustomEvent(ROOM_CHAT_EVENT, { detail, bubbles: true, composed: true });

declare global {
  interface HTMLElementEventMap {
    "mc-room-chat": CustomEvent<RoomChatEvent>;
  }
}

declare global {
  interface FeatureEvents {
    [ROOM_CHAT_EVENT]: RoomChatEvent;
  }
}

/** The longest chat line: `mc-chat-compose` enforces it (its `max`), so no surface repeats the rule. */
export const MAX_CHAT_LINE = 280;
