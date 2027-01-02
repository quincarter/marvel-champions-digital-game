/**
 * The villain phase tucked away for review (the owner's request, 2026-10-14): once the recap closes into the player
 * phase, the round's villain phase stays one press away, on a drawer handle at the table's edge, until the next villain
 * phase replaces it. Pressing it brings the same recap back over the table, read-only, with Close.
 *
 * Pure: the snapshot the recap needs (the phase's walkthrough, the game before it and after it), and the rules for
 * when the Board shows the handle and which way the docked phase slides.
 */
import type { GameState, PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { FormFactor, Rect, TableSide } from "./layout.js";
import type { Walkthrough } from "./villain-walkthrough.js";

export interface VillainReview {
  /** The round whose villain phase this was. */
  readonly round: number;
  readonly walkthrough: Walkthrough;
  /** The game before the phase began (the recap's "before" numbers). */
  readonly before: GameState | null;
  /** The game when the recap closed (its "after" numbers): the review shows the phase as it ended, not the table now. */
  readonly after: GameState;
  readonly viewer: PlayerId | null;
}

/** The handle shows in the player phase of the round right after the reviewed one, and nowhere else. */
export function showReviewHandle(review: VillainReview | null, game: GameState | null): boolean {
  if (!review || !game || game.outcome) return false;
  return game.step.phase === "player" && game.round === review.round + 1;
}

export type SlideEdge = "right" | "top" | "bottom";

/**
 * Where the phase comes from and goes back to. Docked: the edge of the screen its panel stands on. Over the whole
 * screen: the one a phase of this form factor usually docks on.
 */
export function villainSlideEdge(
  formFactor: FormFactor,
  docked?: { readonly kind: string; readonly panel: Rect; readonly viewport: Rect },
): SlideEdge {
  if (docked?.kind === "rail") return "right";
  if (docked?.kind === "band")
    return docked.panel.y + docked.panel.height >= docked.viewport.y + docked.viewport.height ? "bottom" : "top";
  switch (formFactor) {
    case "desktop":
      return "right";
    case "tabletLandscape":
      return "top";
    default:
      return "bottom";
  }
}

/** How far `rect` travels to be fully off `viewport` past `edge`: the slide's offset. */
export function slideOffset(edge: SlideEdge, rect: Rect, viewport: Rect): { readonly dx: number; readonly dy: number } {
  switch (edge) {
    case "right":
      return { dx: viewport.x + viewport.width - rect.x, dy: 0 };
    case "top":
      return { dx: 0, dy: viewport.y - (rect.y + rect.height) };
    case "bottom":
      return { dx: 0, dy: viewport.y + viewport.height - rect.y };
  }
}

/** How wide the drawer handle is; a phone's play area stops this far short of the edge while it shows (#227). */
export const REVIEW_HANDLE_WIDTH = 36;

/**
 * The drawer handle at the table's right edge, centered on the height from `top` to `bottom`. Up to 260 tall, 150 where
 * there is room, and never taller than the band itself: on a short screen a 150 minimum ran over the chrome and the hand
 * pinned above and below the table (#1375).
 */
export function reviewHandleRect(viewport: Rect, top: number, bottom: number): Rect {
  const width = REVIEW_HANDLE_WIDTH;
  const room = Math.max(0, bottom - top);
  const height = Math.round(Math.min(room, Math.min(260, Math.max(150, room * 0.8))));
  return { x: viewport.x + viewport.width - width, y: Math.round((top + bottom - height) / 2), width, height };
}

/** Below this much of the play area in view, the handle hides until the table scrolls back to it. */
const MIN_PLAY_BAND = 80;

/**
 * The handle's band with a bar grown up over the table (a pay step's lines): it ends above the bar's words, and with
 * too little left the handle hides, as it does for too little of the play area.
 */
export function handleBandAbove(
  band: { readonly top: number; readonly bottom: number },
  strip: Rect | null,
): { readonly top: number; readonly bottom: number } | null {
  if (!strip || strip.y >= band.bottom) return band;
  const bottom = strip.y - 4;
  return bottom - band.top < MIN_PLAY_BAND ? null : { top: band.top, bottom };
}

/** What the handle wants of a villain's picture, and the least it takes where his name and statuses leave no more. */
const SIDE_HANDLE = 44;
const SIDE_HANDLE_LEAST = 30;
/** What a villain drawn as a side leaves free under his tag while the handle shows: his notes fold away sooner. */
export const SIDE_HANDLE_ROOM = SIDE_HANDLE + 16;
/** Lower than this the handle names the round alone. */
const SHORT_HANDLE = 150;

/** What the handle says at this height, and whether it reads up the handle or, on the lowest, across it. */
export function handleWords(round: number, height: number): { readonly words: string; readonly turned: boolean } {
  if (height < 60) return { words: t("board.round", { round }), turned: false };
  const words = height < SHORT_HANDLE ? t("board.round", { round }) : t("board.reviewHandle", { round });
  return { words: `◂ ${words}`, turned: true };
}

/**
 * The height the handle centers on: level with the play area (the owner, 2026-10-14), but only the part of it inside
 * the table window, since the play area scrolls with an enlarged card size while the chrome and the hand stay pinned
 * (#1375). With too little of the play area in view the handle hides (null) rather than sit over the zones beside it,
 * which are not kept clear of it; B / N and View still reopen the recap. With no play area on this tab (another phone
 * tab, whose content is all kept clear of it), the whole table window. Where the villain is a whole side of the table
 * and stands beside the play area, his picture: under his tag and above what is written
 * over it, from `stackTop` down (his name and numbers, and any notes).
 */
export function reviewHandleBand(
  playArea: Rect | null,
  tableWindow: Rect,
  villain?: { readonly side: TableSide; readonly stackTop: number; readonly tagFoot: number },
): { readonly top: number; readonly bottom: number } | null {
  const windowBottom = tableWindow.y + tableWindow.height;
  if (villain && playArea && villain.side.rect.y + villain.side.rect.height > playArea.y) {
    const top = Math.max(villain.tagFoot + 8, tableWindow.y);
    const bottom = Math.min(villain.stackTop - 8, windowBottom);
    return bottom - top >= SIDE_HANDLE_LEAST ? { top, bottom } : null;
  }
  if (!playArea) return { top: tableWindow.y, bottom: windowBottom };
  const top = Math.max(playArea.y, tableWindow.y);
  const bottom = Math.min(playArea.y + playArea.height, windowBottom);
  return bottom - top >= MIN_PLAY_BAND ? { top, bottom } : null;
}
