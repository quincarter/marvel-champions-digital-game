/**
 * Putting the room chat into its own window, for every screen that offers Pop out (the lobby's chat, the table's): one
 * set of rules (`platform/chat-popout.ts`, `live/chat-popout-protocol.ts`).
 */
import { mintPopoutToken } from "../live/chat-popout-protocol.js";
import { artLanguageNow } from "../art/art-source.js";
import { openChatPopout } from "../platform/chat-popout.js";
import { armChatPopout } from "../platform/room.js";

/** Resolves false when no window could open (a blocked pop-up): the chat stays where it is. */
export function popOutRoomChat(roomId: string, draft = ""): Promise<boolean> {
  // This tab's own token: the window's channel is named for it, so another tab in this browser never joins it.
  const token = mintPopoutToken();
  armChatPopout(token, draft);
  return openChatPopout(roomId, token, artLanguageNow());
}
