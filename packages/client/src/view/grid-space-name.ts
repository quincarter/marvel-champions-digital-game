import type { GameEvent, GameState } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { CardLanguage } from "../art/card-language.js";

export const TIC_TAC_TOE = "44057";

/** The card's three columns, as its script labels them. */
export const SPACE_OPTION = /^Column ([123])$/;
export const isGridColumnLabel = (label: string): boolean => SPACE_OPTION.test(label);

type GridSpaceCounter = `r${1 | 2 | 3}c${1 | 2 | 3}`;
export const isGridSpace = (name: string): name is GridSpaceCounter => /^r[1-3]c[1-3]$/.test(name);

/** The counter kinds the catalog words; a kind not listed keeps its own name. */
const COUNTER_WORDS = [
  "ammo",
  "arrow",
  "barrage",
  "charge",
  "charm",
  "chime",
  "civilian",
  "delay",
  "dart",
  "energy",
  "evasion",
  "evidence",
  "fatigue",
  "freeze",
  "glider",
  "glory",
  "growth",
  "infamy",
  "invocation",
  "lock",
  "madness",
  "magnet",
  "magnetic",
  "momentum",
  "poison",
  "power",
  "progress",
  "rage",
  "ratings",
  "rebirth",
  "recon",
  "sand",
  "secret",
  "shatter",
  "soul",
  "speed",
  "squirrel",
  "stamina",
  "support",
  "synergy",
  "time",
  "toon",
  "vengeance",
] as const;
const isWorded = (name: string): name is (typeof COUNTER_WORDS)[number] =>
  (COUNTER_WORDS as readonly string[]).includes(name);

/**
 * A counter kind as the table says it. Tic-Tac-Toe (44057) keeps each filled space as a counter named by its row and
 * column ("r1c3"), which is said as that space ("top-right") with the words the log uses.
 */
export const shownCounterName = (name: string, lang?: CardLanguage): string => {
  if (isGridSpace(name)) return t(`logLine.counterType.${name}`, undefined, lang);
  return isWorded(name) ? t(`counter.name.${name}`, undefined, lang) : name;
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
