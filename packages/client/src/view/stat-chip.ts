/** A character's stat in a few letters on its own color ("ATK 2★▲"), for a picture with no room for starbursts. */

export interface StatWords {
  readonly label: string;
  readonly value: string;
  /** What is written after the value. */
  readonly extra?: string;
}

const CHAR = 6.1;

export const chipWidth = (stat: StatWords, labelled: boolean): number =>
  Math.ceil(((labelled ? stat.label.length + 0.6 : 0) + stat.value.length + (stat.extra?.length ?? 0)) * CHAR) + 7;
