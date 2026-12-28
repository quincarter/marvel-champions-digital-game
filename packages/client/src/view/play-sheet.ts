/**
 * The "every card you have in play" sheet of a table of loose cards, as plain data: what it lists, where each card and
 * button goes, and when a choice the game asks for needs it. `scenes/board/loose/play-sheet.ts` draws it.
 */
import type { PendingChoice } from "@mc/engine";
import type { BoardInputHold } from "./board-read-only.js";
import { choiceSheetKey } from "./choice-sheet-sync.js";
import { CARD_ASPECT, type BoardLayout, type FormFactor, type Rect } from "./layout.js";

export type PlayGroup = "ally" | "upgrade" | "support" | "other";

/** The groups in the order the sheet lists them. */
export const PLAY_GROUPS: readonly PlayGroup[] = ["ally", "upgrade", "support", "other"];

export const isPlayGroup = (group: string | null): group is PlayGroup =>
  (PLAY_GROUPS as readonly (string | null)[]).includes(group);

export interface PlaySheetCard<Id extends string = string> {
  readonly id: Id;
  readonly group: PlayGroup;
  readonly ready: boolean;
}

export interface PlaySheetSection<Id extends string = string> {
  readonly group: PlayGroup;
  /** Every card of the group, whatever is filtered out. */
  readonly total: number;
  readonly ready: number;
  readonly ids: readonly Id[];
}

export interface PlaySheetFilter<Id extends string = string> {
  readonly readyOnly?: boolean;
  /** A forced pick shows only what may be chosen. */
  readonly only?: ReadonlySet<Id> | null;
}

export const playSheetCounts = (cards: readonly PlaySheetCard[]): { total: number; ready: number } => ({
  total: cards.length,
  ready: cards.filter((card) => card.ready).length,
});

/** The groups with something to show, each copy of a card listed on its own. */
export function playSheetSections<Id extends string>(
  cards: readonly PlaySheetCard<Id>[],
  filter: PlaySheetFilter<Id> = {},
): readonly PlaySheetSection<Id>[] {
  const { only } = filter;
  return PLAY_GROUPS.flatMap((group) => {
    const held = cards.filter((card) => card.group === group && (!only || only.has(card.id)));
    const shown = filter.readyOnly ? held.filter((card) => card.ready) : held;
    if (shown.length === 0) return [];
    const { total, ready } = playSheetCounts(held);
    return [{ group, total, ready, ids: shown.map((card) => card.id) }];
  });
}

/** The player's own half where a layout names none: their identity, play area and piles, down to the screen's foot. */
export function playSheetRect(layout: Pick<BoardLayout, "zones" | "viewport" | "playSheet">): Rect {
  if (layout.playSheet) return layout.playSheet;
  const { viewport, zones } = layout;
  const own = [zones.me, zones.playArea, zones.myPiles].filter((zone): zone is Rect => zone !== null);
  if (own.length === 0) return { ...viewport, y: viewport.y + viewport.height / 2, height: viewport.height / 2 };
  const margin = 12;
  const x = Math.max(viewport.x, Math.min(...own.map((zone) => zone.x)) - margin);
  const right = Math.min(viewport.x + viewport.width, Math.max(...own.map((zone) => zone.x + zone.width)) + margin);
  const y = Math.max(viewport.y, Math.min(...own.map((zone) => zone.y)) - margin);
  return { x, y, width: right - x, height: viewport.y + viewport.height - y };
}

const GAP = 12;
const DESKTOP_CARD = 124;
/** The sheet width a tablet gives each card across. */
const TABLET_COLUMN = 110;
/** A section heading's row, and the room over a row of cards for a ring or a badge. */
export const PLAY_SHEET_HEADING = 34;
const ROW_PAD = 8;

export const playSheetPad = (width: number): number => (width < 600 ? 10 : 18);

/** Cards across: 3 on a phone, one for every 110 px (3 to 6) on a tablet, and as many as read well on a desktop. */
export function playSheetColumns(formFactor: FormFactor, width: number): number {
  if (formFactor === "phone") return 3;
  if (formFactor !== "desktop") return Math.min(6, Math.max(3, Math.floor(width / TABLET_COLUMN)));
  const room = width - 2 * playSheetPad(width);
  return Math.max(3, Math.floor((room + GAP) / (DESKTOP_CARD + GAP)));
}

export interface PlaySheetRow {
  readonly top: number;
  readonly height: number;
}

export interface PlaySheetCell<Id extends string = string> {
  readonly id: Id;
  readonly group: PlayGroup;
  readonly row: number;
  /** In the list's content: `x` on screen, `y` from the content's own top. */
  readonly rect: Rect;
}

export interface PlaySheetGrid<Id extends string = string> {
  /** Headings and card rows, top to bottom; the list scrolls a row into view by its index. */
  readonly rows: readonly PlaySheetRow[];
  readonly headings: readonly { readonly section: PlaySheetSection<Id>; readonly row: number; readonly rect: Rect }[];
  readonly cells: readonly PlaySheetCell<Id>[];
  readonly height: number;
}

/** The sections laid out in the list's window `view`: cards as wide as the columns allow, never taller than it. */
export function playSheetGrid<Id extends string>(
  view: Rect,
  columns: number,
  sections: readonly PlaySheetSection<Id>[],
): PlaySheetGrid<Id> {
  const pad = playSheetPad(view.width);
  const room = view.width - 2 * pad;
  const tallest = Math.max(60, view.height - PLAY_SHEET_HEADING - 2 * ROW_PAD);
  const widest = Math.floor(tallest * CARD_ASPECT);
  // A short window gets more, smaller columns, so a whole card is always in it.
  const across = Math.max(columns, Math.ceil((room + GAP) / (widest + GAP)));
  const width = Math.floor((room - GAP * (across - 1)) / across);
  const height = Math.floor(width / CARD_ASPECT);
  const rows: PlaySheetRow[] = [];
  const headings: { section: PlaySheetSection<Id>; row: number; rect: Rect }[] = [];
  const cells: PlaySheetCell<Id>[] = [];
  let top = 0;
  const addRow = (rowHeight: number): number => {
    rows.push({ top, height: rowHeight });
    top += rowHeight;
    return rows.length - 1;
  };
  for (const section of sections) {
    const headingTop = top;
    const heading = addRow(PLAY_SHEET_HEADING);
    headings.push({
      section,
      row: heading,
      rect: { x: view.x + pad, y: headingTop, width: room, height: PLAY_SHEET_HEADING },
    });
    for (let from = 0; from < section.ids.length; from += across) {
      const rowTop = top;
      const row = addRow(height + 2 * ROW_PAD);
      section.ids.slice(from, from + across).forEach((id, column) => {
        const rect = { x: view.x + pad + column * (width + GAP), y: rowTop + ROW_PAD, width, height };
        cells.push({ id, group: section.group, row, rect });
      });
    }
  }
  return { rows, headings, cells, height: top };
}

/** Where the list is scrolled when opened on `group`: its heading at the top, the first group as it lies. */
export function playSheetScrollFor(grid: PlaySheetGrid, group: PlayGroup): number {
  const at = grid.headings.findIndex((heading) => heading.section.group === group);
  return at > 0 ? grid.rows[grid.headings[at]!.row]!.top : 0;
}

export interface PlaySheetHeader {
  readonly height: number;
  readonly title: Rect;
  /** One per asked width, in order, right-aligned. */
  readonly buttons: readonly Rect[];
}

const BUTTON_HEIGHT = 44;
const TITLE_HEIGHT = 46;
const TITLE_LEAST = 200;

/** The bar over the list: title left and buttons right, or the buttons on a line of their own when there is no room. */
export function playSheetHeader(rect: Rect, buttonWidths: readonly number[]): PlaySheetHeader {
  const pad = playSheetPad(rect.width);
  const room = rect.width - 2 * pad;
  const gaps = Math.max(0, buttonWidths.length - 1) * 8;
  const asked = buttonWidths.reduce((sum, width) => sum + width, 0);
  const stacked = room - asked - gaps - 10 < TITLE_LEAST;
  const scale = asked + gaps > room ? (room - gaps) / asked : 1;
  const top = rect.y + 8 + (stacked ? TITLE_HEIGHT + 4 : 0);
  let x = rect.x + rect.width - pad - (asked * scale + gaps);
  const buttons = buttonWidths.map((width) => {
    const button = { x, y: top + (TITLE_HEIGHT - BUTTON_HEIGHT) / 2, width: width * scale, height: BUTTON_HEIGHT };
    x += button.width + 8;
    return button;
  });
  const titleWidth = stacked ? room : buttons.length > 0 ? buttons[0]!.x - 10 - rect.x - pad : room;
  return {
    height: (stacked ? TITLE_HEIGHT + 4 : 0) + TITLE_HEIGHT + 16,
    title: { x: rect.x + pad, y: rect.y + 8, width: titleWidth, height: TITLE_HEIGHT },
    buttons,
  };
}

/**
 * The engine's prompts that can be answered by picking cards in play: a target, a card pick (an ability's or a cost's,
 * which is also the Board's own cost question, `view/local-choice.ts`), where a card attaches, a tied ranking, and the
 * discards the ally and restricted limits force. The rest either offer something that is not a card
 * (counters, numbers, a defender's "no one"), split an amount, set an order, or have a payment sheet of their own.
 */
const PICK_PROMPTS: ReadonlySet<PendingChoice["prompt"]["kind"]> = new Set([
  "chooseTarget",
  "chooseCards",
  "chooseCostCards",
  "chooseAttachmentTarget",
  "chooseRankedTie",
  "discardOverAllyLimit",
  "discardRestricted",
]);

/**
 * The decision the Board would open its own sheet for, or null. An open villain phase is not a reason against: it
 * keeps the table read-only for its whole walkthrough, and its decisions are still this player's to make.
 */
export function boardQuestion(
  hold: BoardInputHold,
  asked: { readonly pending: PendingChoice | null; readonly local: PendingChoice | null },
): PendingChoice | null {
  if (hold.replay || hold.leaving) return null;
  return asked.pending && !hold.heldElsewhere ? asked.pending : asked.local;
}

/** Whether the sheet may open by itself for `question`: once, and never over a lesson's own decision sheet. */
export function playSheetMayOpen(input: {
  readonly question: PendingChoice | null;
  readonly guided: boolean;
  readonly answering: boolean;
  /** `choiceSheetKey` of the decision it last opened for. */
  readonly openedFor: string | null;
}): boolean {
  const { question, guided, answering, openedFor } = input;
  return question !== null && !guided && !answering && choiceSheetKey(question) !== openedFor;
}

export type PlaySheetAction = "confirm" | "peek" | "backOut" | "readyOnly" | "close";

/** The header's buttons: a decision's own (with Back out when it can be taken back), else those for reading. */
export function playSheetActions(question: { readonly backOut: unknown } | null): readonly PlaySheetAction[] {
  if (!question) return ["readyOnly", "close"];
  return question.backOut ? ["confirm", "peek", "backOut"] : ["confirm", "peek"];
}

/** True when every answer to `choice` is one of `inPlay`, so the sheet can put the whole question. */
export function isInPlayPick(choice: Pick<PendingChoice, "prompt" | "options">, inPlay: ReadonlySet<string>): boolean {
  return (
    PICK_PROMPTS.has(choice.prompt.kind) &&
    choice.options.length > 0 &&
    choice.options.every(
      (option) => option.ref.kind === "card" && !option.picksMany && inPlay.has(option.ref.instanceId),
    )
  );
}

export interface SeenCard {
  readonly id: string;
  /** Drawn only as a small picture in a group tile. */
  readonly tiled: boolean;
  /** A card of its own in a row (not one tucked against a host, which shows only its edge). */
  readonly ownPlace: boolean;
}

/** Less of a card's width than this left in its row counts as out of sight. */
const SEEN_SHARE = 0.6;

/**
 * True when the table does not show `card`: it is folded into a group tile, the layout drew no spot for it, or its row
 * has scrolled it away. A copy stacked under another is not: it is as good as the one on top.
 */
export function outOfSight(card: SeenCard, spots: ReadonlyMap<string, Rect>): boolean {
  const spot = spots.get(card.id);
  if (card.tiled || !spot) return true;
  return card.ownPlace && spot.width < spot.height * CARD_ASPECT * SEEN_SHARE;
}

/** Whether a choice opens the sheet by itself: a pick of the player's cards in play with any of them out of sight. */
export function choiceNeedsPlaySheet(
  choice: Pick<PendingChoice, "prompt" | "options">,
  cards: readonly SeenCard[],
  spots: ReadonlyMap<string, Rect>,
): boolean {
  if (!isInPlayPick(choice, new Set(cards.map((card) => card.id)))) return false;
  const offered = new Set(choice.options.map((option) => (option.ref.kind === "card" ? option.ref.instanceId : "")));
  return cards.some((card) => offered.has(card.id as never) && outOfSight(card, spots));
}

/** The game event the sheet raises when it starts or stops asking a question of its own. */
export const PLAY_SHEET_ANSWERING = "mc-play-sheet-answering";

/**
 * What the sheet says to the scenes under it, as the decision sheet's peek banner does (`choice-peek.ts`): `covering`
 * while it lies over the player's half, `peeking` while only its Choose button is left, `answering` while it puts the
 * engine's (or the Board's) decision in the choice sheet's place.
 */
export interface PlaySheetState {
  readonly open: boolean;
  readonly peeking: boolean;
  readonly answering: boolean;
}

let state: PlaySheetState = { open: false, peeking: false, answering: false };

export const setPlaySheetState = (next: PlaySheetState): void => void (state = next);
/** Up and in view: not waiting hidden under the villain phase. */
export const playSheetShown = (): boolean => state.open;
export const playSheetCovering = (): boolean => state.open && !state.peeking;
export const playSheetPeeking = (): boolean => state.open && state.peeking;
export const playSheetAnswering = (): boolean => state.open && state.answering;
