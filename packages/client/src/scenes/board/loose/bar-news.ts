/**
 * What the Board keeps between draws for the title bar's strip on a table of loose cards (`view/loose-online.ts`): the
 * newest chat line and room line while they are still news, and where focus was before the player took it to a question.
 * A line's few seconds start when it is first shown, never while something stands in front of it.
 */

import { t } from "../../../i18n/translate.js";
import type { RoomState } from "../../../live/room-state.js";
import type { FocusTarget } from "../../../view/focus.js";
import {
  barNoticeOf,
  CHAT_NOTICE_MS,
  pressArmed,
  QuestionFocus,
  roomPromptKey,
  type BarNotice,
} from "../../../view/loose-online.js";
import type { PromptView } from "../../../view/room-prompts.js";
import { markChatRead } from "../../../view/room-chat-unread.js";
import { newChatFromOthers } from "../../../view/room-notices.js";
import { msg } from "../../../view/log-words.js";
import type { LogState } from "../../../view/log-lines.js";

interface RoomLine {
  readonly id: string;
  /** A catalog message (`view/log-words.ts`), worded in the language of the moment it is read. */
  readonly words: string;
}

/** A room line joins the table's log. Pause and the report read what the table shows, which may wait behind it. */
export function fileRoomLine(
  line: RoomLine | null,
  table: { add(line: RoomLine): void; shown(): LogState },
  session: { gameLog: LogState },
): void {
  if (!line) return;
  table.add(line);
  session.gameLog = table.shown();
}

/** A name a player typed must not read as one of the log's own markers (private use characters). */
const plain = (params: PromptView["params"]): PromptView["params"] =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      typeof value === "string" ? value.replace(/[\uE000-\uF8FF]/g, "") : value,
    ]),
  );

export class BarNews {
  #chat: { readonly key: string; readonly name: string; readonly text: string; until: number | null } | null = null;
  /** The room line that asks nothing, remembered until its prompt has gone. `spent`: its time is up and dealt with. */
  #line: { readonly key: string; until: number | null; spent?: boolean } | null = null;
  #toLog: RoomLine | null = null;
  /** My waiting request whose line has had its time, passed over so what waits behind it is told. */
  #passed: string | null = null;
  #expired: "dismiss" | "passOver" | null = null;
  /** Where focus went back to from a question, and when. */
  #movedBack: { readonly to: string; readonly at: number } | null = null;
  #lines = 0;
  #current: BarNotice | null = null;
  readonly #focus = new QuestionFocus<FocusTarget>();

  /** A new board starts with nothing to tell. */
  reset(): void {
    this.#chat = null;
    this.#current = null;
    this.#line = null;
    this.#toLog = null;
    this.#passed = null;
    this.#expired = null;
    this.#movedBack = null;
    this.#focus.reset();
  }

  /** Takes the newest line another player said; true when there is one to tell. `poppedOut`: it was read elsewhere. */
  heard(before: RoomState, after: RoomState, poppedOut = false): boolean {
    if (poppedOut) {
      markChatRead(after.chat);
      this.#chat = null;
      return false;
    }
    const line = newChatFromOthers(before, after).at(-1);
    if (!line) return false;
    this.#chat = { key: `chat:${line.live}`, name: line.name ?? "", text: line.text, until: null };
    return true;
  }

  /** The player opened the chat: the line is no longer news. */
  read(): void {
    this.#chat = null;
  }

  /** What a redraw is keyed on. */
  chatKey(now: number): string {
    const chat = this.#live(this.#chat, now) ? this.#chat!.key : "";
    return this.#line && !this.#live(this.#line, now) ? `${chat}-` : chat;
  }

  /** The notice to draw now; `press` sends a room prompt's button, `openChat` the chat's. */
  notice(input: {
    readonly prompt: PromptView | null;
    readonly readyCheck: boolean;
    readonly now: number;
    readonly press: (index: number) => void;
    readonly openChat: () => void;
  }): BarNotice | null {
    const { prompt, now, press } = input;
    const room: BarNotice | null = prompt
      ? {
          key: roomPromptKey(prompt.prompt),
          text: t(prompt.titleKey, prompt.params) + (prompt.more > 0 ? ` (+${prompt.more})` : ""),
          detail: prompt.detail,
          actions: prompt.actions.map((action, index) => ({
            label: t(action.labelKey),
            primary: index === prompt.actions.length - 1 || action.id === "take-over" || action.id === "host-claim",
            onPress: () => press(index),
          })),
          // My own request's answer and a bare host line only tell.
          asks: prompt.prompt.kind !== "answer" && prompt.actions.length > 0,
          urgent: prompt.prompt.kind === "host" && prompt.actions.length > 0,
        }
      : null;
    this.#follow(room, prompt);
    const chat = this.#live(this.#chat, now) ? this.#chat : null;
    this.#current = barNoticeOf({
      room: room && !room.asks && !this.#live(this.#line, now) ? null : room,
      chat: chat
        ? {
            key: chat.key,
            text: t("chat.wrote", { name: chat.name }),
            detail: chat.text,
            actions: [{ label: t("chat.openNew"), primary: true, onPress: input.openChat }],
            asks: false,
            urgent: false,
          }
        : null,
      readyCheck: input.readyCheck,
    });
    const shown = this.#current?.key;
    for (const timed of [this.#chat, this.#line])
      if (timed && timed.key === shown) timed.until ??= now + CHAT_NOTICE_MS;
    this.#expire(room, prompt, now);
    return this.#current;
  }

  #live(timed: { readonly until: number | null } | null, now: number): boolean {
    return timed !== null && (timed.until === null || now < timed.until);
  }

  /** A new line that asks nothing is kept for the log as well: it leaves the strip after a few seconds. */
  #follow(room: BarNotice | null, prompt: PromptView | null): void {
    if (!room || !prompt) {
      this.#line = null;
      return;
    }
    if (room.asks) {
      // A question in front hides what waits behind it, which stays told; with nothing behind, it has gone.
      if (prompt.more === 0) this.#line = null;
      return;
    }
    if (this.#line?.key === room.key) return;
    this.#line = { key: room.key, until: null };
    this.#toLog = { id: `room:${++this.#lines}`, words: msg(prompt.titleKey, plain(prompt.params)) };
  }

  /**
   * An answer to my request stays first among the prompts until it is dismissed: once its time is up it is dismissed,
   * or, still waiting on the host, passed over, so the next prompt ("The host left") gets through.
   */
  #expire(room: BarNotice | null, prompt: PromptView | null, now: number): void {
    const line = this.#line;
    if (!line || line.spent || line.key !== room?.key || this.#live(line, now)) return;
    if (prompt?.prompt.kind !== "answer") return;
    line.spent = true;
    if (prompt.prompt.status === "waiting") {
      this.#passed = line.key;
      this.#expired = "passOver";
    } else this.#expired = "dismiss";
  }

  /** What an expired answer now needs done, once. */
  takeExpired(): "dismiss" | "passOver" | null {
    const expired = this.#expired;
    this.#expired = null;
    return expired;
  }

  /** The prompt to leave out of the room's list; forgotten once my request is no longer waiting. */
  passedOver(room: Pick<RoomState, "myRequest">): string | null {
    if (room.myRequest?.status !== "waiting") this.#passed = null;
    return this.#passed;
  }

  /** A key press just after focus came back from a question was aimed at the question, not at where focus now is. */
  swallows(focus: FocusTarget, now: number): boolean {
    const back = this.#movedBack;
    return back !== null && back.to === JSON.stringify(focus) && !pressArmed(back.at, now);
  }

  /** The room line to add to the log, once. */
  takeLogLine(): RoomLine | null {
    const line = this.#toLog;
    this.#toLog = null;
    return line;
  }

  /** How long the line now shown has left, so the board can redraw when it goes; null for what stays. */
  expiresIn(now: number): number | null {
    const shown = this.#current?.key;
    const timed = [this.#chat, this.#line].find((each) => each !== null && each.key === shown);
    return timed?.until != null ? Math.max(0, timed.until - now) : null;
  }

  /** The key of a question the strip is waiting on an answer to; null when it asks nothing. */
  get asking(): string | null {
    return this.#current?.asks ? this.#current.key : null;
  }

  /** The strip's own button at `index` (the chat's); null when it is a room prompt's. */
  ownAction(index: number): (() => void) | null {
    const current = this.#current;
    if (!current || !current.key.startsWith("chat:")) return null;
    return current.actions[index]?.onPress ?? null;
  }

  /** The player moved focus from `from` onto the strip's buttons. */
  entered(from: FocusTarget | null): void {
    this.#focus.entered(this.#current?.key ?? null, from);
  }

  /** Where focus should go now that this is drawn; `undefined` leaves it (`view/loose-online.ts#QuestionFocus`). */
  focusFor(current: FocusTarget | null, now: number): FocusTarget | null | undefined {
    const next = this.#focus.next(this.#current?.key ?? null, current, { kind: "prompt", index: 0 });
    if (next !== undefined) this.#movedBack = { to: JSON.stringify(next), at: now };
    return next;
  }
}
