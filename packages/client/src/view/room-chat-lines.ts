/**
 * The chat lines a screen draws, the one presenter the lobby panel and the in-game dialog share. A line is keyed by the
 * `seq` the room gave it when it arrived (never its position in the shown window), so when the window is full and the
 * oldest line is dropped the others keep their elements and exactly one line is added.
 */
import type { ChatLineModel } from "../components/room-chat/mc-chat-lines/mc-chat-lines.types.js";
import { t } from "../i18n/translate.js";
import type { RoomChatLine } from "../live/room-state.js";

export function chatLineModels(lines: readonly RoomChatLine[]): readonly ChatLineModel[] {
  return lines.map((line) => ({
    id: String(line.seq),
    who: line.server ? t("room.chat.server") : (line.name ?? "?"),
    text: line.text,
    mine: line.mine === true,
    ...(line.server ? { server: true as const } : {}),
  }));
}

/**
 * The one transcript update policy the lobby's Chat panel and the in-game chat dialog share, driven by each line's `seq`
 * (never the count, which stops moving once the room keeps its newest 200): the transcript has changed when its lines' seqs
 * or any displayed field differ from what was last drawn (a new or evicted line, a corrected name, a change anywhere in the
 * history), and, separately, it scrolls to the end when the newest seq is a different one.
 */
export class ChatTranscript {
  #drawn: string | null = null;
  #last: number | null = null;

  /** What the transcript shows, line by line: each line's seq and every displayed field (sender, text, time, mine). */
  static #fingerprint(chat: readonly RoomChatLine[]): string {
    return JSON.stringify(chat.map((line) => [line.seq, line.name ?? null, line.text, line.at, line.mine]));
  }

  /** Takes `chat` as already drawn, without asking for a scroll (a screen that opens on the history as it stands). */
  prime(chat: readonly RoomChatLine[]): void {
    this.#drawn = ChatTranscript.#fingerprint(chat);
    this.#last = chat.at(-1)?.seq ?? -1;
  }

  /** Whether `chat` differs from what was last drawn, in ids or in any displayed field (nothing drawn yet: yes). Does not record it. */
  changed(chat: readonly RoomChatLine[]): boolean {
    return this.#drawn === null || ChatTranscript.#fingerprint(chat) !== this.#drawn;
  }

  /** Records `chat` as drawn: whether it changed, and (separately, by the newest seq alone) whether to go to the newest line. */
  update(chat: readonly RoomChatLine[]): { readonly changed: boolean; readonly toEnd: boolean } {
    const changed = this.changed(chat);
    const toEnd = this.#last === null || (chat.at(-1)?.seq ?? -1) !== this.#last;
    this.prime(chat);
    return { changed, toEnd };
  }
}
