/**
 * `McTipToast`'s own layout (guided mode G10e part 2, `docs/guided-mode.md` §4 G10e; fixed post-merge — see this
 * module's own git history — after browser verification found the first placement sitting directly over the END
 * TURN/Flip buttons and the right side of the hand on desktop, and over the whole hand on phone): where the
 * opportunistic-tip surface sits, given the viewport and the board's own zone rects (`table-layouts/board-layout.ts`)
 * this frame. Unlike `guide-callout-model.ts`'s `guideCalloutLayoutOf` this never anchors to a specific board thing
 * — an opportunistic tip has no single taught control the way a scripted lesson step does (§5.3's own tips are
 * about something that just happened on the table generally, not "tap this") — so there are exactly two fixed
 * placements, both computed from real zone rects so the toast can never land on top of a control:
 *
 *  - **Desktop, tablet landscape (not small-screen): the lower-right of the play area**, pinned above the hand row —
 *    `playAreaRect`'s own bottom edge already sits a gutter above `handRect` on the long table, and
 *    the play area never shares a row with the log, the encounter deck/discard or the action bar (those live in the
 *    villain band, above the player band, or the action bar strictly below the hand) — so anchoring inside
 *    `playAreaRect` is clear of all four by construction, not by a clamp against each one individually.
 *  - **Phone, tablet portrait (small-screen): just above the hand strip**, spanning `handRect`'s own width rather than
 *    the villain-band zones behind whichever tab happens to be open (those can legitimately still show through
 *    partially — the brief only promises the hand stays visible and tappable, not that every zone on the current
 *    tab is uncovered).
 */
import type { Rect } from "./layout.js";

const GUTTER = 16;
/** Gap between the toast's own bottom edge and the hand's top edge. */
const HAND_GAP = 12;

/** The room a tip's folded line needs to say anything useful. */
const STRIP_MIN = 150;

/**
 * Where a tip waits folded on a phone's table of loose cards (#659): one line over the title bar, up to `right` (its
 * first button), so no card, threat or health is covered until the player opens it. Null when there is no room.
 */
export function tipStripRect(bar: Rect, right: number): Rect | null {
  const x = bar.x + 6;
  const width = Math.round(right - 6 - x);
  return width >= STRIP_MIN ? { x, y: bar.y + 2, width, height: bar.height - 4 } : null;
}

export interface TipToastLayoutInput {
  readonly viewport: Rect;
  /** True on phone / tablet portrait (`view/layout.ts#isSmallScreen`). */
  readonly smallScreen: boolean;
  /** The board's own hand zone rect this frame (`table-layouts/board-layout.ts` never returns this null). */
  readonly handRect: Rect;
  /**
   * The board's own play area zone rect this frame — only read when `smallScreen` is false. Null falls back to the
   * viewport: Classic's long table always places one, another table layout may not.
   */
  readonly playAreaRect: Rect | null;
  readonly width: number;
  readonly height: number;
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));

export function tipToastRectOf(input: TipToastLayoutInput): Rect {
  const { viewport, handRect, width, height } = input;
  const minY = viewport.y + GUTTER;

  if (input.smallScreen) {
    const minX = handRect.x + GUTTER;
    const maxX = handRect.x + handRect.width - GUTTER - width;
    const x = clamp(handRect.x + (handRect.width - width) / 2, minX, maxX);
    const maxY = handRect.y - HAND_GAP - height;
    const y = clamp(maxY, minY, maxY);
    return { x, y, width, height };
  }

  const area = input.playAreaRect ?? viewport;
  const minX = area.x + GUTTER;
  const maxX = area.x + area.width - GUTTER - width;
  const x = clamp(maxX, minX, maxX);
  // Bottom-right of the play area, but never lower than a gutter above the hand. On Classic's long table the play
  // area's own bottom edge already clears the hand; another table layout may place it otherwise.
  const bottomLimit = Math.min(area.y + area.height, handRect.y - HAND_GAP);
  const maxY = bottomLimit - height;
  const y = clamp(maxY, minY, maxY);
  return { x, y, width, height };
}
