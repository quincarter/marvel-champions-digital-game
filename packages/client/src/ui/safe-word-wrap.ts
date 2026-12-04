/**
 * Keeps a word-wrapped label from throwing when its line is narrower than one letter.
 *
 * Phaser's `Text.advancedWordWrap` (what `setWordWrapWidth(width, true)` and `fitWrapped` use) throws
 * "wordWrapWidth < a single character" when it cannot fit even one letter on a line. A label is only that narrow for a
 * moment: a panel growing or shrinking over a tween (the villain dock, the form fan) lays the table out at every
 * in-between width, and a column squeezed to a few pixels can't keep one letter. That throw lands
 * inside the board's redraw, the frame guard (`frame-guard.ts`) drops the tween that was resizing it, and the table is
 * left half drawn with the choice on screen unreachable (#1205: "cannot select any option" while declaring a defender).
 *
 * A line narrower than a letter now wraps one letter to a line, as if it were exactly one letter wide, and draws
 * clipped or overlapping for that moment instead of ending the redraw. Text that fits is wrapped exactly as Phaser
 * does: the original runs first, and only its throw takes the slower path.
 */
import Phaser from "phaser";

/** The part of `Phaser.GameObjects.Text` the guard wraps. */
export interface WordWrapper {
  letterSpacing: number;
  advancedWordWrap(text: string, context: CanvasRenderingContext2D, wordWrapWidth: number): string;
}

type Wrap = WordWrapper["advancedWordWrap"];

/** The width of the widest single letter in `text`, letter spacing included: the narrowest line that holds it. */
export function widestLetter(text: string, context: CanvasRenderingContext2D, letterSpacing: number): number {
  let widest = 0;
  // By UTF-16 unit, which is how Phaser shaves a word down, and by code point, which is how it is drawn.
  for (const letter of new Set([...text.split(""), ...Array.from(text)])) {
    if (/\s/.test(letter)) continue;
    widest = Math.max(widest, context.measureText(letter).width + letterSpacing * letter.length);
  }
  return widest;
}

/** Phaser's error for a line that can't hold one letter: the only one the guard answers. */
const ONE_LETTER_ERROR = /wordWrapWidth < a single character/;

const isOneLetterError = (error: unknown): boolean => error instanceof Error && ONE_LETTER_ERROR.test(error.message);

/** Marks a guarded wrap, so installing twice on one prototype wraps it once. */
const GUARDED = Symbol("safeWordWrap");

let warned = false;

/**
 * `advancedWordWrap`, but a line narrower than one letter wraps a letter to a line instead of throwing. Any other error is
 * Phaser's or ours to see, and is thrown as before.
 */
export function safeWordWrap(original: Wrap): Wrap {
  const guarded: Wrap = function (this: WordWrapper, text, context, wordWrapWidth) {
    try {
      return original.call(this, text, context, wordWrapWidth);
    } catch (error) {
      if (!isOneLetterError(error)) throw error;
      if (!warned) {
        warned = true;
        // Once, so a width that stays under a letter outside a resize still shows up in the console.
        console.warn(
          `[mc] a label was laid out ${wordWrapWidth}px wide, under one letter: wrapping a letter to a line`,
        );
      }
      const floor = Math.ceil(widestLetter(text, context, this.letterSpacing));
      try {
        return original.call(this, text, context, Math.max(wordWrapWidth, floor));
      } catch (retry) {
        if (!isOneLetterError(retry)) throw retry;
        // Still not one letter (a context that measures every letter as 0px wide): draw the text unwrapped.
        return text;
      }
    }
  };
  (guarded as Wrap & { [GUARDED]?: true })[GUARDED] = true;
  return guarded;
}

/** Guards every `Text` in the app, the lazy labels and rexUI's own alike. Call once, before the game is created. */
export function installSafeWordWrap(proto: WordWrapper = Phaser.GameObjects.Text.prototype as WordWrapper): void {
  if ((proto.advancedWordWrap as Wrap & { [GUARDED]?: true })[GUARDED]) return;
  proto.advancedWordWrap = safeWordWrap(proto.advancedWordWrap);
}
