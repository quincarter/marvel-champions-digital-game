import type { GameEvent, GameState } from "@mc/engine";
import { en } from "../i18n/en.js";
import { t, type MessageKey } from "../i18n/translate.js";

export const TIC_TAC_TOE = "44057";

/** The card's three columns, as its script labels them. */
export const SPACE_OPTION = /^Column ([123])$/;
export const isGridColumnLabel = (label: string): boolean => SPACE_OPTION.test(label);

type GridSpaceCounter = `r${1 | 2 | 3}c${1 | 2 | 3}`;
export const isGridSpace = (name: string): name is GridSpaceCounter => /^r[1-3]c[1-3]$/.test(name);

/**
 * Tic-Tac-Toe (44057) keeps each filled space as a counter named by its row and column ("r1c3"). The table says which
 * space that is ("top-right") with the words the log uses. Every other counter has the log's word for it too, or the
 * name it has when the log knows none.
 */
export const shownCounterName = (name: string): string => {
  const key = `logLine.counterType.${name}`;
  return Object.hasOwn(en, key) ? t(key as MessageKey) : name;
};

/**
 * Whether `event` is a space taken because it was its row's last. It is always three in a line, which the grid shows
 * (`view/tic-tac-toe-placed.ts`) and the counter's own log line names, so "Column 3" is neither a notice nor a line. A
 * guest following the host's pacing has the log line for another seat's use, as for that seat's other scenes.
 */
export function isLastSpaceTaken(event: GameEvent, game: GameState): boolean {
  if (event.type !== "optionChosen" || !event.onlyOption || !isGridColumnLabel(event.label)) return false;
  const source = event.unavailable?.sourceInstanceId;
  return source != null && game.instances[source]?.cardId === TIC_TAC_TOE;
}
