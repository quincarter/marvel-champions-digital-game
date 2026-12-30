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

/** An enemy's scheme before its attack, as its card prints them; everything else keeps its order. */
export const schemeFirst = <T extends { readonly label: string }>(stats: readonly T[]): readonly T[] => [
  ...stats.filter(({ label }) => label === "SCH"),
  ...stats.filter(({ label }) => label !== "SCH"),
];

const CHAR = 6.1;
/** What a star or an arrow takes past a letter, and what a missing value's dash does. */
const WIDE = 2.9;
const DASH = 5;

/** The chip's edge takes up the width of one mark: a second one needs the room, or the words are shrunk to fit. */
export function chipWidth({ label, value, extra = "" }: StatWords, labelled: boolean): number {
  const dash = value === "—" ? DASH : 0;
  const letters = (labelled ? label.length + 0.6 : 0) + value.length + extra.length;
  return Math.ceil(letters * CHAR + dash + (extra.length > 1 ? extra.length * WIDE : 0)) + 7;
}
