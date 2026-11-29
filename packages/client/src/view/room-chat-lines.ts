/**
 * The chat lines a screen draws, the one presenter the lobby panel and the in-game dialog share. A line is keyed by the
 * `seq` the room gave it when it arrived (never its position in the shown window), so when the window is full and the
 * oldest line is dropped the others keep their elements and exactly one line is added.
 */
import type { ChatLineModel } from "../components/room-chat/mc-chat-lines/mc-chat-lines.types.js";
import type { RoomChatLine } from "../live/room-state.js";

export function chatLineModels(lines: readonly RoomChatLine[]): readonly ChatLineModel[] {
  return lines.map((line) => ({
    id: String(line.seq),
    who: line.name ?? "?",
    text: line.text,
    mine: line.mine === true,
  }));
}
