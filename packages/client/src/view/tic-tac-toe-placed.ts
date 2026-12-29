/**
 * Tic-Tac-Toe (44057) making three in a line (issue #1655): the grid with the last token landing, the line through it
 * and the card that paid, in the overlay Rock, Paper, Scissors plays in. The card deals its damage and is discarded at
 * once, so without this the line is never seen; a row's last space is not even asked for, as the engine takes a lone
 * option itself (RRG 1.8 "Choose (Option)", p. 12). Plain data; `ui/tic-tac-toe-placed.ts` draws it.
 */
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { cueFor, type MotionCue } from "./motion-sounds.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { isGridColumnLabel, shownCounterName, TIC_TAC_TOE } from "./grid-space-name.js";
import type { Rect } from "./layout.js";
import {
  GRID_ROWS,
  gridPaidWith,
  ticTacToeLayout,
  type GridLayout,
  type GridSpace,
  type TicTacToeGrid,
} from "./tic-tac-toe-grid.js";

export interface GridSpotlight {
  readonly kind: "grid";
  readonly key: string;
  readonly source: InstanceId;
  readonly playerId: PlayerId;
  /** The grid as it stood with the token down, `placed` among its spaces. */
  readonly grid: TicTacToeGrid;
  readonly placed: GridSpace;
  /** The three spaces of the line, end to end; two lines when the token closed both. */
  readonly lines: readonly (readonly GridSpace[])[];
  readonly paidWith: readonly InstanceId[];
}

/** Rows, columns and diagonals, as indexes into the grid's nine spaces. */
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

/**
 * The scene for a command's `events`, or null when they made no line. `before` is the game as it stood before them, and
 * `trail` the commands so far: the payment is some answers back, before the character to heal was chosen.
 */
export function gridSpotlightOf(
  events: readonly GameEvent[],
  before: GameState,
  trail: readonly BackOutTrailEntry[],
  version: number,
): GridSpotlight | null {
  const at = events.findIndex((event) => event.type === "optionChosen" && isGridColumnLabel(event.label));
  const added = at < 0 ? undefined : events.slice(at).find((event) => event.type === "counterAdded");
  if (added?.type !== "counterAdded") return null;
  const source = added.instanceId;
  const card = before.instances[source];
  const playerId = card?.controllerId;
  if (!card || !playerId || (card.cardId as string) !== TIC_TAC_TOE) return null;

  const spaces = GRID_ROWS.flatMap((type, index) =>
    [1, 2, 3].map((column): GridSpace => {
      const id = `r${index + 1}c${column}`;
      const filled = id === added.counterType || (card.counters[id] ?? 0) > 0;
      return { row: index + 1, column, type, state: filled ? "filled" : "closed", optionId: null, stop: null };
    }),
  );
  const placed = spaces.find((space) => `r${space.row}c${space.column}` === added.counterType);
  const lines = LINES.map((line) => line.map((index) => spaces[index]!)).filter(
    (line) => line.includes(placed!) && line.every((space) => space.state === "filled"),
  );
  if (!placed || lines.length === 0) return null;
  return {
    kind: "grid",
    key: `grid:${source}:${version}`,
    source,
    playerId,
    grid: { source, step: "space", spaces },
    placed,
    lines,
    paidWith: gridPaidWith(trail, source).slice(0, 3),
  };
}

export const gridSpotlightWords = (spot: GridSpotlight): { readonly verdict: string; readonly outcome: string } => ({
  verdict: t("ticTacToe.line"),
  outcome: t("ticTacToe.lastSpace", { space: shownCounterName(`r${spot.placed.row}c${spot.placed.column}`) }),
});

/** The line is struck when the verdict shows (`view/table-scene.ts`); a pop for each of its three marks. */
const LINE_AT_MS = 1000;
const LINE_STEP_MS = 120;
export const linePopCues = (): readonly MotionCue[] =>
  [0, 1, 2].map((mark) => cueFor("line-pop", LINE_AT_MS + mark * LINE_STEP_MS));

const TITLE = 52;
const WORDS = 92;
const PAD = 14;

export interface GridSpotlightLayout {
  readonly title: { readonly x: number; readonly y: number };
  /** The grid, and the paper it and the cards sit on; null on a screen too short for it, which has the words alone. */
  readonly shown: { readonly panel: Rect; readonly board: GridLayout } | null;
  readonly words: { readonly x: number; readonly y: number; readonly width: number };
}

/** The grid and the cards that paid, centred between the title and the words. */
export function gridSpotlightLayout(view: Rect, paidCards: number): GridSpotlightLayout {
  const width = Math.min(view.width - 24, 620);
  const room = Math.min(view.height - TITLE - WORDS - 16, 460);
  const x = view.x + view.width / 2;
  const top = view.y + (view.height - TITLE - WORDS - room) / 2;
  const area = { x: x - width / 2 + PAD, y: top + TITLE + PAD, width: width - PAD * 2, height: room - PAD * 2 };
  const board = ticTacToeLayout(area, paidCards);
  const wordsWidth = Math.min(view.width - 24, 560);
  if (!board) {
    const y = view.y + (view.height - TITLE - WORDS) / 2;
    return { title: { x, y: y + TITLE / 2 }, shown: null, words: { x, y: y + TITLE, width: wordsWidth } };
  }
  const right = board.paid ? board.paid.x + board.paid.width : board.grid.x + board.grid.width;
  const panel = {
    x: board.grid.x - PAD,
    y: board.grid.y - PAD,
    width: right - board.grid.x + PAD * 2,
    height: board.grid.height + PAD * 2,
  };
  return {
    title: { x, y: panel.y - TITLE / 2 },
    shown: { panel, board },
    words: { x, y: panel.y + panel.height + 10, width: wordsWidth },
  };
}
