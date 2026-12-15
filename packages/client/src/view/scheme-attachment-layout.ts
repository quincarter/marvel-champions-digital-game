/**
 * Room for the attachment strips on a scheme row (#1443), as pure geometry (`scenes/board/schemes.ts` draws them).
 *
 * A scheme's attachments (Juston Seyfert on a side scheme, Focused Defense on Tower Defense's main scheme) are drawn as
 * foot strips under its subtitle, at most `SCHEME_ATTACHMENT_ROWS` of them (the last stands for the rest as "+N
 * attached"). The row reserves the height they need, the way a main scheme reserves it for its area notes
 * (`SchemeListInput.mainExtra`), so a scheme with attachments is a taller row instead of a row that loses them to its
 * subtitle on every normal table. Only when the reserve still does not fit (a very short panel, a phone held sideways)
 * are the names put in the subtitle instead.
 */

import { FOOT_STRIP_HEIGHT } from "./foot-strip-layout.js";

/** At most this many attachment strips on a scheme; past it the last strip stands for the rest ("+2 attached"). */
export const SCHEME_ATTACHMENT_ROWS = 2;
/** The shortest attachment strip a scheme draws above its meter; with less room it names them in its subtitle. */
export const SCHEME_ATTACHMENT_MIN = 14;
/** The gap between two strips. */
const STRIP_GAP = 3;

/** The strips a scheme with `count` attachments draws: one each, up to the cap. */
export function schemeAttachmentStripCount(count: number): number {
  return Math.max(0, Math.min(count, SCHEME_ATTACHMENT_ROWS));
}

/** The height the strips themselves need, with no gap above or below. */
export function schemeAttachmentStripsHeight(count: number): number {
  const rows = schemeAttachmentStripCount(count);
  return rows === 0 ? 0 : rows * (FOOT_STRIP_HEIGHT + STRIP_GAP) - STRIP_GAP;
}

/** The strips and the gap that follows them: what a large card's text block under it reserves for them. */
export function schemeAttachmentReserve(count: number): number {
  const height = schemeAttachmentStripsHeight(count);
  return height === 0 ? 0 : height + STRIP_GAP;
}

/**
 * What a scheme row (full meter, which any row tall enough for strips uses: the compact one is for rows under 60px)
 * spends on everything but the strips, from its top edge: the name (one line) and the subtitle (one line) to `TEXT_TOP`
 * (the 48px floor where the area notes start), then the notes, the printed ability line when the scheme has one (the
 * strips give way to nothing, so it is reserved at one line), a 4px gap and the 18px meter with its 8px margin.
 */
const TEXT_TOP = 36;
const AREA_FLOOR = 48;
const METER_BAND = 30;

export interface SchemeRowNeeds {
  readonly attachments: number;
  /** Scenario area lines drawn above the strips (`SchemePanel.areaNotes`). */
  readonly notes?: number;
  /** Whether the scheme has a printed ability line of its own, which keeps its room under the strips. */
  readonly ability?: boolean;
}

/** The height of a row that is not strips: what stands between a row's top and its strips, and under them. */
function rowOverhead({ notes = 0, ability = false }: SchemeRowNeeds): number {
  return (
    (notes > 0 ? AREA_FLOOR : TEXT_TOP) +
    notes * (FOOT_STRIP_HEIGHT + STRIP_GAP) +
    (ability ? FOOT_STRIP_HEIGHT + STRIP_GAP : 0) +
    METER_BAND
  );
}

/** The free height for strips in a row `rowHeight` tall: the arithmetic `drawScheme` ends up with, as an estimate. */
export function schemeAttachmentFree(rowHeight: number, needs: SchemeRowNeeds): number {
  return rowHeight - rowOverhead(needs);
}

/** The shortest row that shows every one of its strips; 0 for a scheme with no attachments. */
export function schemeRowNeeded(needs: SchemeRowNeeds): number {
  return needs.attachments > 0 ? rowOverhead(needs) + schemeAttachmentStripsHeight(needs.attachments) : 0;
}

/** How much a row of `base` px grows to show its strips (0 when it already has the room, or has no attachments). */
export function schemeRowGrowth(base: number, needs: SchemeRowNeeds): number {
  return Math.max(0, Math.ceil(schemeRowNeeded(needs) - base));
}

export type SchemeAttachmentRoom =
  | { readonly kind: "none" }
  | { readonly kind: "strips"; readonly height: number }
  | { readonly kind: "subtitle" };

/**
 * Where a scheme's attachments go given the free height between what is already drawn and the meter (`free`, already
 * less whatever a later line the scheme must keep, its printed ability, will take): strips of `height` when at least one
 * short strip fits, otherwise the subtitle.
 */
export function schemeAttachmentRoom(count: number, free: number): SchemeAttachmentRoom {
  if (count <= 0) return { kind: "none" };
  if (free < SCHEME_ATTACHMENT_MIN) return { kind: "subtitle" };
  return { kind: "strips", height: Math.min(free, schemeAttachmentStripsHeight(count)) };
}
