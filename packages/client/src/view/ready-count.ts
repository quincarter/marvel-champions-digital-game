/** How many of a group's cards are ready, and the clear ways of saying it where room runs out. Pure. */

import { t, tPlural } from "../i18n/translate.js";

export const readyCount = (cards: readonly { readonly exhausted: boolean }[]): number =>
  cards.filter((card) => !card.exhausted).length;

/** "3 ready", said after a heading that already gives the group's size. */
export const readyWords = (ready: number): string => `${ready} ${tPlural("board.playArea.ready", ready)}`;

/** "4/5 ready", which needs no other number beside it. A bare number is never a form of this. */
export const readyOfWords = (ready: number, total: number): string => t("board.playArea.readyOf", { ready, total });
