/**
 * A press on a hand card that cannot be played, on the new tables: the card hops and a line says why
 * (`scenes/board/refusal-note.ts`). That it cannot be played is the engine's answer, never a judgement made here; the
 * form a card or a Team-Up needs is worded here, from the game as it stands.
 */
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { languageNow, t } from "../i18n/translate.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { formLockedSentence, neededForm } from "./form-locked-ability.js";
import type { IllegalReason } from "./highlights.js";
import { rectsOverlap, type BoardLayout, type Rect } from "./layout.js";
import { bezier } from "./setup-timeline.js";
import { teamUpFormWhyNot, teamUpWhyNot } from "./team-up-model.js";

export const REFUSAL = { hopMs: 320, rise: 18, top: 0.4, noteMs: 4000 } as const;

/** How far up the card is, `ms` into its hop. */
export function hopOffset(ms: number): number {
  const t = ms / REFUSAL.hopMs;
  if (t <= 0 || t >= 1) return 0;
  // Ease-out over the whole hop, with straight steps up and down.
  const share = bezier(0, 0, 0.58, 1, t);
  return -REFUSAL.rise * (share < REFUSAL.top ? share / REFUSAL.top : (1 - share) / (1 - REFUSAL.top));
}

/**
 * The line: the card that bars it where one does, else the engine's sentence in the app's language, and the hand tag's
 * word where there is no translation of it.
 */
export function refusalWords(message: string, tag: string | null, barredBy: string | null): string {
  if (barredBy) return t("inspect.attackBarredBy", { card: barredBy });
  const words = basicRefusalWords(message);
  const line = languageNow() !== "en" && words === message && tag ? tag : words;
  return `${line.charAt(0).toUpperCase()}${line.slice(1).replace(/\.$/, "")}.`;
}

/** What a card in `seat`'s hand that their form rules out says: the form it needs, and which side for a Team-Up. */
export function wrongFormWords(game: GameState, seat: PlayerId, id: InstanceId): string | null {
  const teamUp = teamUpFormWhyNot(game, seat, id);
  if (teamUp) return `${teamUp}.`;
  const form = neededForm(game, seat);
  return form && formLockedSentence(form);
}

/**
 * `refusalWords` for a card in `seat`'s hand, in Inspect's words where the engine's sentence is a log line: a card the
 * player's form rules out (`wrongFormWords`), and a Team-Up card whose character is in play on another side, of whom
 * the engine's "needs Gwen Stacy in play" reads as false.
 */
export function handRefusalWords(
  game: GameState,
  seat: PlayerId,
  id: InstanceId,
  reason: Pick<IllegalReason, "code" | "message">,
  tag: string | null,
  barredBy: string | null,
): string {
  const { code, message } = reason;
  const said = (code === "wrong_form" ? wrongFormWords(game, seat, id) : null) ?? teamUpWhyNot(game, id, message);
  // Worded already, so there is no gap in the translation for the tag to fill.
  return refusalWords(said, said === message ? tag : null, barredBy);
}

/**
 * Where the line's box goes: in the bottom right corner (along the foot on a small screen), moved off whatever control
 * it would lie on there: to the left of it where that is free, else above it. Never over the action buttons, the hand
 * or `drawn` (the hand's cards as they stand, which rise over their zone, and the piles).
 */
export function refusalNoteRect(
  { viewport, zones, basics, smallScreen }: BoardLayout,
  height: number,
  drawn: readonly Rect[] = [],
): Rect {
  const width = smallScreen ? viewport.width - 16 : Math.min(420, viewport.width * 0.36);
  const x = smallScreen ? viewport.x + 8 : viewport.x + viewport.width - width - 12;
  const keep = [zones.actionBar, zones.hand, basics, ...drawn].filter((rect): rect is Rect => !!rect);
  const top = zones.chrome.y + zones.chrome.height + 4;
  const on = (box: Rect): Rect[] => keep.filter((rect) => rectsOverlap(box, rect));
  let box = { x, y: viewport.y + viewport.height - height - 8, width, height };
  for (let hit = on(box); hit.length > 0 && box.y > top; hit = on(box)) {
    const left = { ...box, x: Math.min(...hit.map((rect) => rect.x)) - width - 8 };
    if (!smallScreen && left.x >= viewport.x + 8 && on(left).length === 0) return left;
    box = { ...box, y: Math.max(top, Math.min(...hit.map((rect) => rect.y)) - height - 8) };
  }
  return box;
}

export interface RefusalNote {
  readonly id: string;
  readonly name: string;
  readonly words: string;
  /** When it was said, on the scene's clock. */
  readonly at: number;
  /** The game's version and the seat it was said to: it is for neither a later game state nor another seat. */
  readonly version: number;
  readonly seat: string;
}

/** The line on the table, if any, and the way to take down what was drawn of it. */
export class HeldRefusal<Note extends RefusalNote = RefusalNote> {
  #note: Note | null = null;
  #clear: (() => void) | null = null;

  get note(): Note | null {
    return this.#note;
  }

  show(note: Note): void {
    this.end();
    this.#note = note;
  }

  drew(clear: () => void): void {
    this.#clear = clear;
  }

  /** The table is being drawn over, or thrown away: what was drawn of the line goes with it. */
  redrawn(): void {
    this.#clear = null;
  }

  /** Takes `note` down, unless a later one has taken its place. */
  end(note: Note | null = this.#note): void {
    if (!note || note !== this.#note) return;
    this.#note = null;
    this.#clear?.();
    this.#clear = null;
  }

  /** The line to draw now: none once the game has moved on, another seat is shown or something covers the table. */
  stands(version: number, seat: string | null, covered: boolean): Note | null {
    const note = this.#note;
    if (note && (note.version !== version || note.seat !== seat || covered)) this.end();
    return this.#note;
  }
}
