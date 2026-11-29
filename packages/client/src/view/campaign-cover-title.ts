/**
 * A box name split into two roughly-balanced lines by word count ("The Rise of Red Skull" → "The Rise of" / "Red Skull"): tries
 * every split point and keeps whichever leaves the two lines closest in length. A one-word name (or an empty one) returns an empty
 * second line.
 */
export function balancedTwoLines(name: string): readonly [string, string] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [name, ""];
  let best = { at: 1, score: Number.POSITIVE_INFINITY };
  for (let at = 1; at < words.length; at++) {
    const a = words.slice(0, at).join(" ");
    const b = words.slice(at).join(" ");
    const score = Math.abs(a.length - b.length);
    if (score < best.score) best = { at, score };
  }
  return [words.slice(0, best.at).join(" "), words.slice(best.at).join(" ")];
}

/** The size the Cover's title starts from, in px: big enough to nearly fill `maxHeight`, never past 96. It then shrinks to fit its width. */
export function coverTitleSize(maxHeight: number, twoLines: boolean): number {
  return Math.min(96, maxHeight / (twoLines ? 2 * 0.86 : 0.86));
}
