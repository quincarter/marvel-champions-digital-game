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
/** A star, an arrow or a missing value's dash, which run wider than a letter. */
const MARK = 9;

export function chipWidth({ label, value, extra = "" }: StatWords, labelled: boolean): number {
  const dash = value === "—";
  const marks = extra.length + (dash ? 1 : 0);
  const letters = (labelled ? label.length + 0.6 : 0) + (dash ? 0 : value.length);
  return Math.ceil(letters * CHAR + marks * MARK) + 7;
}
