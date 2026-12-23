import { t } from "../i18n/translate.js";

type GridSpaceCounter = `r${1 | 2 | 3}c${1 | 2 | 3}`;
export const isGridSpace = (name: string): name is GridSpaceCounter => /^r[1-3]c[1-3]$/.test(name);

/**
 * Tic-Tac-Toe (44057) keeps each filled space as a counter named by its row and column ("r1c3"). The table says which
 * space that is ("top-right") with the words the log uses; every other counter keeps the name it has.
 */
export const shownCounterName = (name: string): string => (isGridSpace(name) ? t(`logLine.counterType.${name}`) : name);
