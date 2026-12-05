/**
 * The choice sheet's ink title bar height. With a seat shown (more than one hero) the right of the bar holds the seat's
 * name, its thumbnail and the Back out / Peek buttons, which on a narrow sheet left the title a sliver that shrank to a
 * two-line 9px label. A narrow sheet therefore gives the title a row of its own under the seat row, full width, tall
 * enough for the two lines `fitBarTitle` wraps a long title to. A wide sheet keeps the one-row bar it always had.
 */

/** Sheets narrower than this stack the title under the seat row. */
export const STACKED_TITLE_MAX_SHEET_WIDTH = 520;
/** The seat row's height, as it has always been. */
const SEAT_ROW = 56;
/** A title longer than this wraps to two lines on a phone-wide row. */
const ONE_LINE_CHARS = 26;

export interface ChoiceBarLayout {
  /** The whole bar. */
  readonly height: number;
  /** The row the seat, thumbnail and buttons sit in (the whole bar unless stacked). */
  readonly topHeight: number;
  /** The title has its own row under the top one. */
  readonly stacked: boolean;
}

export function choiceBarLayout(input: {
  readonly seat: boolean;
  readonly hasSubtitle: boolean;
  readonly sheetWidth: number;
  readonly title: string;
}): ChoiceBarLayout {
  if (input.seat && input.sheetWidth < STACKED_TITLE_MAX_SHEET_WIDTH) {
    const titleRow = input.title.length > ONE_LINE_CHARS ? 46 : 28;
    const height = SEAT_ROW + titleRow + (input.hasSubtitle ? 16 : 0);
    return { height, topHeight: SEAT_ROW, stacked: true };
  }
  const height = input.seat ? SEAT_ROW : input.hasSubtitle ? 52 : 38;
  return { height, topHeight: height, stacked: false };
}
