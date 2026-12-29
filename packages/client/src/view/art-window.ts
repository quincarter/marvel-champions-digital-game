/**
 * The square cut of a card's picture on its scan, for a small picture beside words (the new tables' log). A share of
 * the scan and a zoom, as `@mc/ui`'s `PictureFocus` takes them, so it is right for a scan of any size.
 */
import type { CardType } from "@mc/content";
import type { PictureFocus } from "@mc/ui";
import { MAIN_SCHEME_ART, SIDE_SCHEME_ART, type ArtWindow } from "./loose-scheme-tiles.js";

/** A printed card's long side over its short one. */
const CARD_RATIO = 88 / 63;
/** Where the art is on an upright card: the drawing's cut, right of the cost and stat column (#659). */
const UPRIGHT_ART: ArtWindow = { x: 0.297, y: 0.12, width: 0.545, height: 0.395 };

/** The largest square of `window` on a scan, `focusY` of the way down what it leaves out. */
function squareOf(window: ArtWindow, sideways: boolean, focusY = 0.3): PictureFocus {
  // In units of the scan's short side.
  const width = sideways ? CARD_RATIO : 1;
  const height = sideways ? 1 : CARD_RATIO;
  const side = Math.min(window.width * width, window.height * height);
  const left = window.x * width + (window.width * width - side) / 2;
  const top = window.y * height + (window.height * height - side) * focusY;
  // With nothing left out on a side there is nothing to choose there.
  const share = (off: number, spare: number): number => (spare > 0 ? off / spare : 0.5);
  return { x: share(left, width - side), y: share(top, height - side), zoom: 1 / side };
}

/** A card's back whole across, so its emblem is told at a glance. */
export const BACK_CUT = squareOf({ x: 0, y: 0, width: 1, height: 1 }, false, 0.5);
const UPRIGHT = squareOf(UPRIGHT_ART, false);
const MAIN_SCHEME = squareOf(MAIN_SCHEME_ART, true);
const SIDE_SCHEME = squareOf(SIDE_SCHEME_ART, true);

export function artCutOf(type: CardType): PictureFocus {
  if (type === "main_scheme") return MAIN_SCHEME;
  if (type === "side_scheme" || type === "player_side_scheme") return SIDE_SCHEME;
  return UPRIGHT;
}
