/**
 * Tic-Tac-Toe (44057) filling the last empty space of a row, which is always three in a line (issue #1655). The engine takes a lone option without
 * asking (RRG 1.8 "Choose (Option)", p. 12), so no sheet shows the token landing or the card that paid: this scene does,
 * in the overlay Rock, Paper, Scissors plays in. Plain data; `ui/tic-tac-toe-placed.ts` draws it.
 */
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { shownCounterName } from "./grid-space-name.js";
import type { Rect } from "./layout.js";
import {
  GRID_ROWS,
  gridPaidWith,
  isGridColumnLabel,
  TIC_TAC_TOE,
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
  readonly paidWith: readonly InstanceId[];
}

/** Whether `event` is a space taken because it was its row's last, for which the grid is shown and not the option list. */
export function isLastSpaceTaken(event: GameEvent, game: GameState): boolean {
  if (event.type !== "optionChosen" || !event.onlyOption || !isGridColumnLabel(event.label)) return false;
  const source = event.unavailable?.sourceInstanceId;
  return source != null && game.instances[source]?.cardId === TIC_TAC_TOE;
}

/** The scene for the last command, or null when it took no last space. */
export function gridSpotlightOf(trail: readonly BackOutTrailEntry[], game: GameState): GridSpotlight | null {
  const last = trail.at(-1);
  const taken = last?.events.findIndex((event) => isLastSpaceTaken(event, game)) ?? -1;
  const choice = last?.events[taken];
  if (!last || choice?.type !== "optionChosen") return null;
  const source = choice.unavailable!.sourceInstanceId!;
  const added = last.events.slice(taken).find((event) => event.type === "counterAdded" && event.instanceId === source);
  if (added?.type !== "counterAdded") return null;

  // Three in a line discards the card, and its tokens with it, in this same command: the spaces come from the log.
  const filled = new Set<string>();
  read: for (const { events } of trail)
    for (const event of events) {
      if (event.type === "cardMoved" && event.instanceId === source) filled.clear();
      else if (event.type === "counterRemoved" && event.instanceId === source) filled.delete(event.counterType);
      else if (event.type === "counterAdded" && event.instanceId === source) filled.add(event.counterType);
      if (event === added) break read;
    }
  const spaces = GRID_ROWS.flatMap((type, index) =>
    [1, 2, 3].map((column): GridSpace => {
      const state = filled.has(`r${index + 1}c${column}`) ? "filled" : "closed";
      return { row: index + 1, column, type, state, optionId: null, stop: null };
    }),
  );
  const placed = spaces.find((space) => `r${space.row}c${space.column}` === added.counterType);
  if (!placed) return null;
  return {
    kind: "grid",
    key: `grid:${trail.length}`,
    source,
    playerId: last.command.playerId,
    grid: { source, step: "space", spaces },
    placed,
    paidWith: gridPaidWith(trail, source).slice(0, 3),
  };
}

export const gridSpotlightWords = (spot: GridSpotlight): { readonly verdict: string; readonly outcome: string } => ({
  verdict: t("ticTacToe.line"),
  outcome: t("ticTacToe.lastSpace", { space: shownCounterName(`r${spot.placed.row}c${spot.placed.column}`) }),
});

const TITLE = 52;
const WORDS = 92;
const PAD = 14;

export interface GridSpotlightLayout {
  readonly title: { readonly x: number; readonly y: number };
  /** The paper the grid and the cards sit on. */
  readonly panel: Rect;
  readonly board: GridLayout;
  readonly words: { readonly x: number; readonly y: number; readonly width: number };
}

/** The grid and the cards that paid, centred between the title and the words; null on a screen too short to show it. */
export function gridSpotlightLayout(view: Rect, paidCards: number): GridSpotlightLayout | null {
  const width = Math.min(view.width - 24, 620);
  const room = Math.min(view.height - TITLE - WORDS - 16, 460);
  const x = view.x + view.width / 2;
  const top = view.y + (view.height - TITLE - WORDS - room) / 2;
  const area = { x: x - width / 2 + PAD, y: top + TITLE + PAD, width: width - PAD * 2, height: room - PAD * 2 };
  const board = ticTacToeLayout(area, paidCards);
  if (!board) return null;
  const right = Math.max(board.grid.x + board.grid.width, ...board.cards.map((card) => card.x + card.width));
  const panel = {
    x: board.grid.x - PAD,
    y: board.grid.y - PAD,
    width: right - board.grid.x + PAD * 2,
    height: board.grid.height + PAD * 2,
  };
  return {
    title: { x, y: panel.y - TITLE / 2 },
    panel,
    board,
    words: { x, y: panel.y + panel.height + 10, width: Math.min(view.width - 24, 560) },
  };
}
