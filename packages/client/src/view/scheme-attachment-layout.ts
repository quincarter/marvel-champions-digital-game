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

/** What a scheme row grows by to hold its attachment strips: the strips and the gap that follows them. */
export function schemeAttachmentReserve(count: number): number {
  const height = schemeAttachmentStripsHeight(count);
  return height === 0 ? 0 : height + STRIP_GAP;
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
