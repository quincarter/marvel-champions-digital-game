/**
 * Whether a chat line may be sent now, one guard for both chat surfaces (the lobby's Chat panel and the in-game dialog). The
 * room socket drops a line while it is not connected (reconnecting, connecting) and the room session does not report that, so
 * the screens must not offer the send then: the line stays in the compose row for a retry once the room is back.
 *
 * This guards what the client can know (the link is up). `say()` only posts the line to the room worker, which is local
 * acceptance; delivery to the room is not reported back to the screens.
 */
import type { RoomConnection } from "../live/room-state.js";

/** `ended`: the room is gone, nothing more will send. `offline`: not connected right now (reconnecting or still connecting). */
export type ChatSendBlock = "ended" | "offline";

/** Why a line cannot be sent on `connection`, or null when it can. */
export function chatSendBlock(connection: RoomConnection): ChatSendBlock | null {
  if (connection === "connected") return null;
  return connection === "ended" ? "ended" : "offline";
}
