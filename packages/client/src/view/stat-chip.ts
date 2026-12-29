/** A character's stat in a few letters on its own color ("ATK 2★▲"), for a picture with no room for starbursts. */

export interface StatWords {
  readonly label: string;
  readonly value: string;
  /** What is written after the value. */
  readonly extra?: string;
}

/** The printed star, and which way the number has moved from what is printed. */
export const statMarks = (stat: { readonly star?: boolean; readonly bonus: number }): string =>
  `${stat.star ? "★" : ""}${stat.bonus === 0 ? "" : stat.bonus > 0 ? "▲" : "▼"}`;

const CHAR = 6.1;
/** A star or an arrow, which runs wider than a letter. */
const MARK = 9;

export const chipWidth = (stat: StatWords, labelled: boolean): number =>
  Math.ceil(((labelled ? stat.label.length + 0.6 : 0) + stat.value.length) * CHAR + (stat.extra?.length ?? 0) * MARK) +
  7;
