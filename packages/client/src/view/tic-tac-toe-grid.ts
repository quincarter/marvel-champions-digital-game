/**
 * Tic-Tac-Toe (44057) as the 3×3 grid its card prints, in place of "Column 1 | Column 2 | Column 3" (issue #1655).
 *
 * The card asks twice: the resource type to spend, which is a row of the grid, then, once it is paid and the character
 * to heal is chosen, the space of that row the damage goes on. Both sheets draw the same grid. On the first, tapping a
 * space picks its row, and the space tapped is kept, so the second opens with it already picked. The answers stay the
 * engine's own option ids; a choice this does not recognise gives null, and the sheet lists its options as rows.
 */
import {
  paymentOptionsPool,
  type ChoiceOption,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import type { BackOutTrailEntry } from "./back-out.js";
import { choiceSourceOf } from "./choice-source.js";
import { SPACE_OPTION, TIC_TAC_TOE } from "./grid-space-name.js";
import type { Rect } from "./layout.js";
import { spentHandCardOf } from "./spend-choice.js";

export type GridType = "energy" | "mental" | "physical";
/** The rows of the printed grid, top to bottom. */
export const GRID_ROWS: readonly GridType[] = ["energy", "mental", "physical"];
const COLUMNS = [1, 2, 3] as const;

const TYPE_OPTION = /^Spend an \[(energy|mental|physical)\] resource$/;
/** The focus stop of a space that shares its row's option with another space. */
export const GRID_STOP = "grid:";

export interface GridSpace {
  readonly row: number;
  readonly column: number;
  readonly type: GridType;
  /** Holds a damage already, can be picked now, or can't. */
  readonly state: "filled" | "open" | "closed";
  /** The engine's option this space picks. */
  readonly optionId: string | null;
  /** This space's focus stop: the option's own id on the first space that picks it, so every option has one. */
  readonly stop: string | null;
}

export interface TicTacToeGrid {
  readonly source: InstanceId;
  /** Picking the resource type (any row), or the space in the row paid for. */
  readonly step: "type" | "space";
  readonly spaces: readonly GridSpace[];
}

const isTicTacToe = (game: GameState, id: InstanceId): boolean => game.instances[id]?.cardId === TIC_TAC_TOE;

/** The row paid for: the type the frame asking noted as it was spent (`as.<type>`). */
function paidRow(game: GameState, choice: PendingChoice): number | null {
  const frame = game.stack.find((candidate) => candidate.frameId === choice.frameId);
  if (frame?.kind !== "effects") return null;
  const row = GRID_ROWS.findIndex((type) => (frame.vars[`as.${type}`] ?? 0) > 0);
  return row < 0 ? null : row + 1;
}

export function ticTacToeGridOf(game: GameState, choice: PendingChoice): TicTacToeGrid | null {
  if (choice.prompt.kind !== "chooseOption" || choice.options.length === 0) return null;
  const source = choiceSourceOf(game, choice)?.instanceId;
  if (!source || !isTicTacToe(game, source)) return null;

  const types = choice.options.map((option) => TYPE_OPTION.exec(option.label)?.[1]);
  const columns = choice.options.map((option) => SPACE_OPTION.exec(option.label)?.[1]);
  const step = types.every(Boolean) ? "type" : columns.every(Boolean) ? "space" : null;
  if (!step) return null;
  const row = step === "space" ? paidRow(game, choice) : null;
  if (step === "space" && row === null) return null;

  const counters = game.instances[source]!.counters;
  const stops = new Set<string>();
  const spaces = GRID_ROWS.flatMap((type, index) =>
    COLUMNS.map((column): GridSpace => {
      const at = { row: index + 1, column, type };
      if ((counters[`r${at.row}c${column}`] ?? 0) > 0) return { ...at, state: "filled", optionId: null, stop: null };
      const picks = step === "type" ? types.indexOf(type) : at.row === row ? columns.indexOf(String(column)) : -1;
      const optionId = choice.options[picks]?.optionId;
      if (optionId === undefined) return { ...at, state: "closed", optionId: null, stop: null };
      const stop = stops.has(optionId) ? `${GRID_STOP}r${at.row}c${column}` : optionId;
      stops.add(optionId);
      return { ...at, state: "open", optionId, stop };
    }),
  );
  // Every answer must be reachable on the grid, or the rows are the honest sheet.
  return choice.options.every((option) => stops.has(option.optionId)) ? { source, step, spaces } : null;
}

/**
 * The resources the engine did not offer whose row still has an empty space. The card bars a type only for a full row
 * or for want of anything to pay with, so what is left here is what the player cannot pay.
 */
export function unpayableTypes(
  grid: TicTacToeGrid,
  unavailable: readonly { readonly label: string }[],
): readonly GridType[] {
  if (grid.step !== "type") return [];
  const barred = unavailable.map(({ label }) => TYPE_OPTION.exec(label)?.[1]);
  return GRID_ROWS.filter(
    (type) => barred.includes(type) && grid.spaces.some((space) => space.type === type && space.state !== "filled"),
  );
}

/** The space the player tapped on a card's first sheet, kept for its second. */
export interface GridPick {
  readonly source: InstanceId;
  /** The question it answered: a pick from a use since undone or given up is not carried into the next. */
  readonly choiceId: string;
  readonly row: number;
  readonly column: number;
}

/** The space shown as picked: the one tapped if it picks what is selected, else the first that does. */
export function pickedSpace(
  grid: TicTacToeGrid,
  selected: readonly string[],
  tapped: GridPick | null,
): GridSpace | null {
  const picks = grid.spaces.filter((space) => space.optionId !== null && selected.includes(space.optionId));
  return (
    picks.find(
      (space) => tapped?.source === grid.source && space.row === tapped.row && space.column === tapped.column,
    ) ??
    picks[0] ??
    null
  );
}

/** What the second sheet opens with: the space tapped on this use's first, when its row is the one paid for. */
export function carriedSelection(
  grid: TicTacToeGrid,
  tapped: GridPick | null,
  trail: readonly BackOutTrailEntry[],
): readonly string[] {
  if (grid.step !== "space" || tapped?.source !== grid.source) return [];
  let answered = false;
  for (const { command } of trail) {
    if (command.type === "useAbility" && command.cardInstanceId === grid.source) answered = false;
    else if (command.type === "resolveChoice" && command.choiceId === tapped.choiceId) answered = true;
  }
  if (!answered) return [];
  const space = grid.spaces.find((at) => at.row === tapped.row && at.column === tapped.column);
  return space?.optionId ? [space.optionId] : [];
}

/** The type Tic-Tac-Toe is asking to be paid, or null when this is not its payment. */
export function gridPaymentTypeOf(game: GameState, choice: PendingChoice): GridType | null {
  // Covering what a resource ability's failed cost left owed (#1235) has the sheet's own words, which say why.
  return choice.prompt.kind === "spendResources" && choice.prompt.shortfall ? null : owedTypeOf(game, choice);
}

function owedTypeOf(game: GameState, choice: PendingChoice): GridType | null {
  const { prompt } = choice;
  if (prompt.kind !== "spendResources" || prompt.formChangeCost) return null;
  // The frame that asks for a failed resource's cover names no card: what it pays for is the ability under it.
  const under = prompt.shortfall
    ? game.stack.find((frame) => frame.kind === "effects" && frame.selfInstanceId !== null)
    : undefined;
  const source = under?.kind === "effects" ? under.selfInstanceId : choiceSourceOf(game, choice)?.instanceId;
  if (!source || !isTicTacToe(game, source)) return null;
  return GRID_ROWS.find((type) => (prompt.requirement[type] ?? 0) > 0) ?? null;
}

/**
 * Tic-Tac-Toe's payment, with only the cards that can pay the type picked: that type, a wild, or an ability that
 * generates either. The engine offers every card, as a payment may hold more than it needs. Anything it will not price
 * alone stays, and so does the whole list if nothing would be left.
 */
export function payableForGrid(game: GameState, choice: PendingChoice, deps: EngineDeps): PendingChoice {
  const asked = owedTypeOf(game, choice);
  if (!asked) return choice;
  const pays = (option: ChoiceOption): boolean => {
    const pool = paymentOptionsPool(game, deps, choice.playerId, [option.optionId], null);
    return pool === null || pool.wild > 0 || pool[asked] > 0;
  };
  // A card with several ways to spend it (Organizational Support, 50014, by exhausting others) stays whole when any of
  // them pays: the sheet draws those ways under the card's plain option (`shownSpendChoice`).
  const cards = new Set(choice.options.filter(pays).map((option) => spentHandCardOf(option.optionId)));
  const options = choice.options.filter((option) => {
    const card = spentHandCardOf(option.optionId);
    return card === null ? pays(option) : cards.has(card);
  });
  if (options.length === 0 || options.length === choice.options.length) return choice;
  return {
    ...choice,
    options,
    minSelections: Math.min(choice.minSelections, options.length),
    maxSelections: Math.min(choice.maxSelections, options.length),
  };
}

/** The cards a command's events spent or used to pay. */
function paidCardsOf(events: readonly GameEvent[]): readonly InstanceId[] {
  const paid = events.flatMap((event): InstanceId[] =>
    event.type === "paymentCommitted"
      ? event.fromHand.map((card) => card.instanceId)
      : event.type === "resourcesGenerated"
        ? [event.instanceId]
        : [],
  );
  return [...new Set(paid)];
}

/**
 * The cards that paid for this use of the card: the first payment in the game's log since the use began, as a response
 * answered after it may have been paid for too. A card in play whose own cost then failed (Grim Resolve, its damage
 * prevented; #1235) paid nothing, and what covered for it is the next payment.
 */
export function gridPaidWith(trail: readonly BackOutTrailEntry[], source: InstanceId): readonly InstanceId[] {
  const uses = trail.map(({ command }) => command.type === "useAbility" && command.cardInstanceId === source);
  const began = uses.lastIndexOf(true);
  let left = began < 0 ? [] : trail.slice(began).map(({ events }) => events);
  let paid: InstanceId[] = [];
  for (;;) {
    const next = left.findIndex((events) => paidCardsOf(events).length > 0);
    if (next < 0) return paid;
    paid = [...paid, ...paidCardsOf(left[next]!)];
    left = left.slice(next);
    const unpaid = (event: GameEvent) => event.type === "resourceCostNotPaid" && paid.includes(event.instanceId);
    const at = left.findIndex((events) => events.some(unpaid));
    if (at < 0) return paid;
    const failed = left[at]!.filter(unpaid);
    // Spent from hand, the card itself still paid: only what its ability added was lost.
    paid = paid.filter(
      (id) =>
        !failed.some(
          (event) => event.type === "resourceCostNotPaid" && event.instanceId === id && !event.spentFromHand,
        ),
    );
    left = [left[at]!.slice(left[at]!.lastIndexOf(failed.at(-1)!) + 1), ...left.slice(at + 1)];
    const covered = left.flat().some((event) => event.type === "paymentShortfallSettled" && event.covered);
    if (!covered) return paid;
  }
}

/** The smallest space a finger can press; on a phone held sideways, a little shorter and much wider. */
const MIN_SPACE = 44;
const MIN_WIDE_SPACE = 32;
const WIDE = 1.9;
const MAX_GRID = 420;
const GAP = 16;
const CARD_RATIO = 88 / 63;
/** The "Paid with" line over the cards. */
export const PAID_CAPTION = 20;

export interface GridLayout {
  readonly grid: Rect;
  /** In the order of `TicTacToeGrid.spaces`. */
  readonly spaces: readonly Rect[];
  /** One for each card that paid, down the grid's right side. */
  readonly cards: readonly Rect[];
  /** The column those cards are centred in, or null with none. */
  readonly paid: { readonly x: number; readonly width: number } | null;
}

/**
 * The grid, with the cards that paid beside it: square, or stretched sideways where the sheet is too short for a square
 * one. Null where even that would be too small to press.
 */
export function ticTacToeLayout(area: Rect, paidCards: number): GridLayout | null {
  const cardWidth = paidCards > 0 ? Math.min(180, Math.max(84, area.width * 0.28)) : 0;
  const beside = paidCards > 0 ? cardWidth + GAP : 0;
  const room = area.width - beside;
  const tall = Math.floor(Math.min(area.height, room, MAX_GRID));
  const square = tall >= MIN_SPACE * 3;
  const wide = square ? tall : Math.floor(Math.min(room, tall * WIDE));
  if (!square && (tall < MIN_WIDE_SPACE * 3 || wide < MIN_SPACE * 3)) return null;
  const x = Math.round(area.x + (room - wide) / 2);
  const y = Math.round(area.y + (area.height - tall) / 2);
  const spaces = [0, 1, 2].flatMap((row) =>
    [0, 1, 2].map((column) => ({
      x: x + (column * wide) / 3,
      y: y + (row * tall) / 3,
      width: wide / 3,
      height: tall / 3,
    })),
  );
  const each = (tall - PAID_CAPTION - (paidCards - 1) * 6) / Math.max(1, paidCards);
  const height = Math.min(each, cardWidth * CARD_RATIO);
  const width = height / CARD_RATIO;
  const cards = Array.from({ length: paidCards }, (_, index) => ({
    x: x + wide + GAP + (cardWidth - width) / 2,
    y: y + PAID_CAPTION + index * (height + 6),
    width,
    height,
  }));
  const paid = paidCards > 0 ? { x: x + wide + GAP, width: cardWidth } : null;
  return { grid: { x, y, width: wide, height: tall }, spaces, cards, paid };
}

/** How wide the closed rows' words run beside the grid, wrapped. */
export const CLOSED_BESIDE = 170;

/**
 * The grid with the closed rows' words, `under` their height across the sheet: under the grid, or beside it where the
 * sheet is too short for both (a phone held sideways). `words` is their centre line and top, or their middle beside it;
 * null when there are none, or no room for them at all.
 */
export function gridWithClosedRows(
  area: Rect,
  paidCards: number,
  under: number | null,
): {
  readonly board: GridLayout;
  readonly words: { readonly place: "under" | "beside"; readonly x: number; readonly y: number } | null;
} | null {
  if (under !== null) {
    const above = ticTacToeLayout({ ...area, height: area.height - under - 8 }, paidCards);
    // Squashed to make room below, the grid is better off with the words at its side.
    const below = above && {
      board: above,
      words: { place: "under" as const, x: area.x + area.width / 2, y: above.grid.y + above.grid.height + 8 },
    };
    if (above && above.grid.width === above.grid.height) return below;
    const left = ticTacToeLayout({ ...area, width: area.width - CLOSED_BESIDE - GAP }, paidCards);
    if (left) {
      const right = left.paid ? left.paid.x + left.paid.width : left.grid.x + left.grid.width;
      const x = right + GAP + CLOSED_BESIDE / 2;
      return { board: left, words: { place: "beside", x, y: left.grid.y + left.grid.height / 2 } };
    }
    if (below) return below;
  }
  const board = ticTacToeLayout(area, paidCards);
  return board && { board, words: null };
}
