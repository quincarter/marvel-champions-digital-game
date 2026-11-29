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

/**
 * The one transcript update policy the lobby's Chat panel and the in-game chat dialog share, driven by each line's `seq`
 * (never the count, which stops moving once the room keeps its newest 200): the transcript has changed when the set of
 * seqs differs from what was last drawn (a new line, an evicted one, a change anywhere in the history), and it scrolls to
 * the end when the newest seq is a different one.
 */
export class ChatTranscript {
  #seqs: string | null = null;
  #last: number | null = null;

  static #seqsOf(chat: readonly RoomChatLine[]): string {
    return chat.map((line) => line.seq).join(",");
  }

  /** Takes `chat` as already drawn, without asking for a scroll (a screen that opens on the history as it stands). */
  prime(chat: readonly RoomChatLine[]): void {
    this.#seqs = ChatTranscript.#seqsOf(chat);
    this.#last = chat.at(-1)?.seq ?? -1;
  }

  /** Whether `chat` differs from what was last drawn (nothing drawn yet: yes). Does not record it. */
  changed(chat: readonly RoomChatLine[]): boolean {
    return this.#seqs === null || ChatTranscript.#seqsOf(chat) !== this.#seqs;
  }

  /** Records `chat` as drawn: whether it changed, and whether the list should go to its newest line. */
  update(chat: readonly RoomChatLine[]): { readonly changed: boolean; readonly toEnd: boolean } {
    const changed = this.changed(chat);
    const toEnd = this.#last === null || (chat.at(-1)?.seq ?? -1) !== this.#last;
    this.prime(chat);
    return { changed, toEnd };
  }
}
