/**
 * The card hover popover's rules (mouse only, at any window size): when it may show, how big the card is drawn, where it sits
 * against the pointer, and which words describe the card's state beside it. Pure and tested; `ui/card-hover-preview.ts`
 * draws what this decides. It reads state and never changes it: the popover takes no input.
 */
import { STATUS_RULES, statusesHeld, type StatusCounts } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { PIP_ORDER } from "./board-model.js";
import type { AnyCard } from "@mc/content";
import { cardHoverFactor, type CardHoverScale } from "../settings.js";
import type { ArtSource, CardFace } from "../art/art-source.js";
import { formFactorFor, type Rect } from "./layout.js";

/** How long the pointer rests on a card before the popover opens, so sweeping across the table flashes nothing. */
export const HOVER_DELAY_MS = 300;
/**
 * How long the pointer rests on a card before its popover's picture is asked for (#1138): early enough to decode
 * within `HOVER_DELAY_MS`, late enough that sweeping across a row of cards fetches and decodes none of them.
 */
export const HOVER_PREFETCH_MS = 100;
/**
 * How long a popover whose card has no picture on hand yet waits for its scan before it shows the generated face
 * instead (#1138). The scan is asked for as the pointer comes onto the card, so it is usually in by the end of
 * `HOVER_DELAY_MS`; this only covers a slow first fetch.
 */
export const HOVER_SCAN_WAIT_MS = 2000;
/** How long it waits for the full-size copy when the table copy could already draw it (a softer copy, same card). */
export const HOVER_FULL_WAIT_MS = 700;

/**
 * Whether a popover about to open waits for its picture rather than show what it has (#1138): nothing until the card
 * can be drawn whole, so the hover never opens on an empty or half-drawn box and then pops. A scan the server has
 * none of shows the generated face at once; one that is slow shows it once its wait runs out.
 */
export function hoverWaitsForArt(input: {
  /** The key the popover would be redrawn from when it lands (`waitingFor` of a build), or null for none. */
  readonly waitingFor: string | null;
  /** The popover drew a scan (the table copy, the full one on its way); false: the generated face stands in. */
  readonly scanned: boolean;
  /** The server has said it has no scan for `waitingFor`. */
  readonly missing: boolean;
  /** How long this card's popover has waited already. */
  readonly waitedMs: number;
}): boolean {
  if (input.waitingFor === null || input.missing) return false;
  return input.waitedMs < (input.scanned ? HOVER_FULL_WAIT_MS : HOVER_SCAN_WAIT_MS);
}

/** Gap between the pointer and the popover's near edge. */
export const HOVER_CURSOR_OFFSET = 22;
/** The popover never comes closer than this to the edge of its area. */
export const HOVER_MARGIN = 8;

export interface HoverGate {
  /** The pointer is a mouse (or pen), not a finger: a touch has long-press Inspect instead. */
  readonly mouse: boolean;
  readonly scale: CardHoverScale;
  /** Keys of every scene running over the Board, Board itself excluded. */
  readonly overlays: readonly string[];
  /** The scene key of the villain phase, so the one overlay allowed to coexist can be told from the rest. */
  readonly villainPhaseKey: string;
  /** Where the docked villain phase panel draws (`Board.villainDockRects().panel`); null when it is not docked. */
  readonly dockPanel: Rect | null;
  readonly viewport: Rect;
}

/**
 * The area the popover may use, or null when it must not show at all.
 *
 * Off for a touch pointer, with the setting off, and whenever any overlay is up over the table. The window's size does
 * not count: a small window or a high Couch mode is still a computer with a mouse. The one exception to the overlay rule
 * is the villain phase while docked beside the table: the table stays live, and the popover keeps to the table's side of
 * the panel, or below a panel that runs across the top (a tablet's band).
 */
export function hoverArea(gate: HoverGate): Rect | null {
  if (!gate.mouse || cardHoverFactor(gate.scale) === null) return null;
  const villain = gate.overlays.includes(gate.villainPhaseKey);
  const others = gate.overlays.filter((key) => key !== gate.villainPhaseKey);
  if (others.length > 0) return null;
  if (!villain) return gate.viewport;
  const panel = gate.dockPanel;
  if (!panel) return null;
  // Along the foot of the screen: what is above it. A panel over the villain's half, or a phone's tab, starts at the
  // left edge too, but stops above the hand and leaves only the title bar over it.
  const foot = panel.y + panel.height >= gate.viewport.y + gate.viewport.height;
  if (foot && panel.x <= gate.viewport.x && panel.y > gate.viewport.y)
    return { ...gate.viewport, height: panel.y - gate.viewport.y };
  const right = Math.min(gate.viewport.x + gate.viewport.width, panel.x);
  if (right - gate.viewport.x >= HOVER_MIN_ROOM) return { ...gate.viewport, width: right - gate.viewport.x };
  const below = panel.y + panel.height;
  const height = gate.viewport.y + gate.viewport.height - below;
  return height >= HOVER_MIN_ROOM ? { ...gate.viewport, y: below, height } : null;
}

/**
 * The villain phase's own cards (the enemy, the revealed encounter card, the interrupt card, the recap's thumbnails):
 * the same mouse-only rule, and nothing over the phase. The choice sheet does not count: while it is above the
 * phase the phase takes no input, and while it is under the phase it is hidden. The popover may use the whole screen.
 */
export function villainHoverArea(gate: {
  readonly mouse: boolean;
  readonly scale: CardHoverScale;
  /** Keys of every scene running over the villain phase that is not the choice sheet. */
  readonly overlays: readonly string[];
  readonly viewport: Rect;
}): Rect | null {
  if (!gate.mouse || cardHoverFactor(gate.scale) === null) return null;
  return gate.overlays.length > 0 ? null : gate.viewport;
}

/**
 * A card shown at least this tall on the table is readable as it is: no popover (the owner, 2026-10-14, on the hero
 * card, "HUGE on desktop as a full sized card"). The same goes for the villain phase's revealed card.
 */
export const HOVER_SKIP_HEIGHT = 230;

/** Whether a card drawn at `onTable` is small enough to be worth a larger copy. */
export function hoverWorthShowing(onTable: Rect): boolean {
  return onTable.height < HOVER_SKIP_HEIGHT;
}

export function rectContains(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function overlapRatio(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / (a.width * a.height + b.width * b.height - inter);
}

/**
 * The card under the pointer. `topmost` is the bounds of the topmost interactive thing at the pointer (null when
 * nothing interactive is there): a card only counts when that is its own tap target, so a card with a button, a
 * sheet or another card drawn over it is not hovered through it. Where several cards' rects hold the point (a
 * stack, a chip inside a panel), the one the topmost thing is shaped like wins.
 */
export function hoverCandidateAt<Id>(
  x: number,
  y: number,
  hitRects: ReadonlyMap<Id, Rect>,
  topmost: Rect | null,
): Id | null {
  if (!topmost) return null;
  let best: Id | null = null;
  let bestRatio = 0.6;
  for (const [id, rect] of hitRects) {
    if (!rectContains(rect, x, y)) continue;
    const ratio = overlapRatio(rect, topmost);
    if (ratio > bestRatio) {
      best = id;
      bestRatio = ratio;
    }
  }
  return best;
}

/**
 * A plain card on a deck screen (no game, no instance) noted for the popover. `through` marks a card shown inside a
 * host that is itself the tap target: a pool grid cell inside a list that handles the tap by pointer position (no
 * interactive object at all), or a deck row's thumbnail inside the row's own button. Its popover opens when nothing
 * interactive is under the pointer, or when the topmost interactive thing is a host holding the whole card.
 */
export interface HoverCardIdRect extends Rect {
  /** The card shown. The map is keyed by a unique slot (`hoverSlotOf`), not by card id: one hero fills several deck rows. */
  readonly cardId: string;
  /** The face to show when it is not the card's default (`defaultFaceFor`): a villain stage, a scheme's B side. */
  readonly face?: CardFace;
  /** The picture to show when it is not that face's own: a promo card on its Extras tile. */
  readonly art?: ArtSource;
  /** The card record itself, for a card that is in no pool yet (a pack the Mod Store shows before it is installed). */
  readonly card?: AnyCard;
  readonly through?: boolean;
}

/** A slot key for one place a card is drawn: stable across redraws and scrolls when `where` is (a row index, a grid index). */
export const hoverSlotOf = (cardId: string, where: string | number): string => `${cardId}@${where}`;

/** The popover's own key for a plain-card slot: it must never equal an instance id, so the two share one pending/shown slot. */
const CARD_KEY_PREFIX = "card-id:";
export const hoverKeyOfCardId = (slot: string): string => `${CARD_KEY_PREFIX}${slot}`;
/** The slot a `hoverKeyOfCardId` key names, or null for an instance key. */
export const slotOfHoverKey = (key: string): string | null =>
  key.startsWith(CARD_KEY_PREFIX) ? key.slice(CARD_KEY_PREFIX.length) : null;

/**
 * Everything a plain card's popover is drawn from, as `HoverPreview` resolves it for the build: the card record and face,
 * the picture (the art source, the texture drawn and its shape; no texture draws the generated face from the record),
 * the card language, and what sets the popover's size (the picture it is beside, the area it is placed in and the Card
 * hover size setting).
 */
export interface PlainHoverInputs {
  readonly cardId: string;
  /** The face drawn (the one asked for, or the card's default). */
  readonly face: unknown;
  /** The art source drawn from, after any override; and the texture key drawn, or null for the generated face. */
  readonly art: unknown;
  readonly artKey: string | null;
  /** The drawn picture's width over height, or null while there is none. */
  readonly aspect: number | null;
  /** Which card record the face comes from: a record replaced by a new one (a pack installed or updated) is another. */
  readonly record: number;
  readonly language: string;
  readonly onScreen: Size;
  readonly area: Size;
  readonly scale: string;
}

/** Two equal signatures draw the same popover (#1110). */
export function plainHoverSignature(inputs: PlainHoverInputs): string {
  const { cardId, face, art, artKey, aspect, record, language, onScreen, area, scale } = inputs;
  return JSON.stringify([
    cardId,
    face ?? null,
    art ?? null,
    artKey,
    aspect === null ? null : Math.round(aspect * 1000),
    record,
    language,
    Math.round(onScreen.width),
    Math.round(onScreen.height),
    Math.round(area.width),
    Math.round(area.height),
    scale,
  ]);
}

/**
 * Whether a screen's redraw leaves a plain card's popover up as it is (#1110). A Lit page redraws in the DOM and leaves
 * the canvas, and so the popover, alone: the popover stays when the pointer is still on the same picture and that
 * picture would draw the same popover. Rebuilding it there faded it in again from nothing on every redraw, and a setup
 * screen redraws when the mouse starts or stops moving (its key hints fold and unfold), so the picture flashed. A draw
 * that destroyed the popover (the Board's, a Phaser-drawn sheet's) or a card in play (its popover shows live state)
 * still rebuilds it.
 */
export function keepsHoverThroughDraw(input: {
  /** The popover's container is still in the scene (the draw did not destroy it). */
  readonly alive: boolean;
  /** The key the popover shows, and the key of the card now under the pointer. */
  readonly shownKey: string | null;
  readonly candidateKey: string | null;
  /** `plainHoverSignature` of what the popover was built from, and of the picture now under the pointer. */
  readonly shownSignature: string | null;
  readonly signatureNow: string | null;
}): boolean {
  const { alive, shownKey, candidateKey, shownSignature, signatureNow } = input;
  if (!alive || shownKey === null || shownKey !== candidateKey) return false;
  if (slotOfHoverKey(shownKey) === null) return false;
  return shownSignature !== null && shownSignature === signatureNow;
}

/**
 * The part of a card's rect that is inside the viewport of the scrolling list (or region) it sits in, or null when none
 * of it is: a card scrolled out of the list's window, or only its overscan row, has no popover, and the pointer is
 * only "over" the part the player can see.
 */
export function clipHoverRect(rect: Rect, viewport: Rect): Rect | null {
  const x = Math.max(rect.x, viewport.x);
  const y = Math.max(rect.y, viewport.y);
  const right = Math.min(rect.x + rect.width, viewport.x + viewport.width);
  const bottom = Math.min(rect.y + rect.height, viewport.y + viewport.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/**
 * The indexes of a uniform-row list's rows with any pixel inside its viewport, given its scroll `offset`: what a list
 * walks to build its on-screen card rects on each pointer move without visiting all of a large pool. Half-open.
 */
export function visibleRowRange(
  offset: number,
  rowHeight: number,
  viewHeight: number,
  count: number,
): { readonly start: number; readonly end: number } {
  if (rowHeight <= 0 || count <= 0 || viewHeight <= 0) return { start: 0, end: 0 };
  const start = Math.max(0, Math.floor(offset / rowHeight));
  const end = Math.min(count, Math.ceil((offset + viewHeight) / rowHeight));
  return { start, end: Math.max(start, end) };
}

/** Whether a `through` card may be hovered under the topmost interactive bounds: nothing there, or a host that holds it. */
export function hoverThroughHost(card: Rect, topmost: Rect | null, slack = 2): boolean {
  if (!topmost) return true;
  return (
    topmost.x <= card.x + slack &&
    topmost.y <= card.y + slack &&
    topmost.x + topmost.width >= card.x + card.width - slack &&
    topmost.y + topmost.height >= card.y + card.height - slack
  );
}

/**
 * The slot of the plain card under the pointer. Cards that are their own tap target follow `hoverCandidateAt`'s shape rule; `through`
 * cards (see `HoverCardIdRect`) are allowed to sit under their host's zone or under no zone at all.
 */
export function hoverCardIdAt(
  x: number,
  y: number,
  cards: ReadonlyMap<string, HoverCardIdRect>,
  topmost: Rect | null,
): string | null {
  const own = new Map<string, Rect>();
  for (const [id, rect] of cards) if (!rect.through) own.set(id, rect);
  const found = hoverCandidateAt(x, y, own, topmost);
  if (found !== null) return found;
  for (const [id, rect] of cards) {
    if (rect.through && rectContains(rect, x, y) && hoverThroughHost(rect, topmost)) return id;
  }
  return null;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * The long side of the card the setting multiplies: a desktop hand card's height. Every card blows up to the same
 * size whatever it is drawn at on the table (the owner, 2026-10-14: the villain and the hero came up far larger than
 * a hand card at the same setting, because their on-table size was what got multiplied). A card drawn larger than
 * that is the exception: see `HOVER_MIN_GROWTH`.
 */
export const HOVER_BASE_LONG_SIDE = 168;

/**
 * The popover is always at least this many times the card as it is drawn on screen, so hovering a card that is
 * already as big as the setting's size (a deck builder cell on a wide window, the hero panel) still enlarges it
 * (the owner, 2026-10-27).
 */
export const HOVER_MIN_GROWTH = 1.5;

/** The least room beside or below a docked panel worth a popover: a hand card grown by `HOVER_MIN_GROWTH`. */
const HOVER_MIN_ROOM = HOVER_BASE_LONG_SIDE * HOVER_MIN_GROWTH;

/**
 * The card drawn in a row or wide panel, `artWidth` across, for `hoverCardSize`: the row's own rect is far wider than the
 * card. A row with no card drawn in it has nothing to grow from, and its 1px square keeps a shape while the scan loads.
 */
export function cardRectInRow(row: Rect, artWidth: number): Rect {
  return artWidth > 0 ? { ...row, width: artWidth, height: row.height - 6 } : { ...row, width: 1, height: 1 };
}

/**
 * The popover card's size: a card whose long side is `HOVER_BASE_LONG_SIDE` times the setting, or `HOVER_MIN_GROWTH`
 * times the long side it is drawn at when that is larger, in the scan's shape (a sideways scheme's long side is its
 * width), never larger than the area less its margins. `aspect` is the scan's width over height; without one the
 * on-table rect's own shape stands in.
 */
export function hoverCardSize(
  cardRect: Rect,
  aspect: number | null,
  scale: CardHoverScale,
  area: Rect,
  margin: number = HOVER_MARGIN,
): Size {
  const factor = cardHoverFactor(scale) ?? 1;
  const ratio = aspect !== null && aspect > 0 ? aspect : cardRect.width / Math.max(1, cardRect.height);
  const onScreenLong = Math.max(cardRect.width, cardRect.height);
  const longSide = Math.max(HOVER_BASE_LONG_SIDE * factor, onScreenLong * HOVER_MIN_GROWTH);
  let width = ratio >= 1 ? longSide : longSide * ratio;
  let height = width / ratio;
  const maxWidth = Math.max(1, area.width - margin * 2);
  const maxHeight = Math.max(1, area.height - margin * 2);
  const fit = Math.min(1, maxWidth / width, maxHeight / height);
  width *= fit;
  height *= fit;
  return { width, height };
}

/** The least part of its own size a popover's card is shrunk to for the text band under it. */
const HOVER_BAND_LEAST = 0.6;

/**
 * `full` made smaller until it and the text band under it fit in `area`. `bandHeight` wraps the band at a card's width
 * and says how tall it is, its gap included: a narrower card wraps its band taller, which leaves the card less room, so
 * it takes a few rounds. Null when the card would have to go below `least` of its size, or to nothing: the band is too
 * long.
 */
export function hoverSizeOverBand(
  full: Size,
  bandHeight: (width: number) => number,
  area: Rect,
  margin: number = HOVER_MARGIN,
  least: number = HOVER_BAND_LEAST,
): Size | null {
  const ratio = full.width / full.height;
  let size = full;
  for (;;) {
    const room = area.height - margin * 2 - bandHeight(size.width);
    if (size.height <= room + 0.5) return size;
    if (room <= 0 || room < full.height * least) return null;
    size = { width: room * ratio, height: room };
  }
}

/**
 * Where the popover's top-left goes: beside the pointer on the right with a gap, flipped to the left when it would
 * run off, centered on the pointer vertically, then clamped inside the area. The clamp is the last word, so nothing
 * ever leaves the area; when it can't clear the pointer on either side it simply stays inside.
 */
export function hoverPlacement(
  cursor: { readonly x: number; readonly y: number },
  size: Size,
  area: Rect,
  offset: number = HOVER_CURSOR_OFFSET,
  margin: number = HOVER_MARGIN,
): { readonly x: number; readonly y: number } {
  const left = area.x + margin;
  const right = area.x + area.width - margin;
  const top = area.y + margin;
  const bottom = area.y + area.height - margin;
  let x = cursor.x + offset;
  if (x + size.width > right) x = cursor.x - offset - size.width;
  let y = cursor.y - size.height / 2;
  x = Math.max(left, Math.min(x, Math.max(left, right - size.width)));
  y = Math.max(top, Math.min(y, Math.max(top, bottom - size.height)));
  return { x, y };
}

/** What is left of `area` to the left of, right of, above and below `rect`. A side with nothing left has no size. */
function sidesAround(area: Rect, rect: Rect): readonly Rect[] {
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  return [
    { ...area, width: rect.x - area.x },
    { ...area, x: right, width: area.x + area.width - right },
    { ...area, height: rect.y - area.y },
    { ...area, y: bottom, height: area.y + area.height - bottom },
  ];
}

/**
 * The part of `area` a popover for the picture at `card` may use on a `screen`, or null when it could not be drawn
 * larger than the picture there. On a desktop's screen, the whole area: the popover sits beside the pointer. On a
 * narrower one that would cover most of the small card it enlarges, so it gets the side of the picture with room to
 * draw it largest; the whole area when no side can enlarge it (a picture that fills most of a small window).
 * `shape` is the card's own rect when `card` is a row or panel it is drawn in.
 */
export function hoverRoomFor(screen: Size, area: Rect, card: Rect, shape: Rect = card): Rect | null {
  if (formFactorFor(screen.width, screen.height) === "desktop") return area;
  const shown = clipHoverRect(card, area);
  if (!shown) return area;
  // A shape much wider than a sideways card is still a panel (a hero's numbers), whose popover is an upright card.
  const drawn = shape.width / Math.max(1, shape.height);
  const ratio = drawn > 1 && drawn < 1.6 ? 7 / 5 : 5 / 7;
  const longSide = (width: number, height: number): number => Math.min(width, height * ratio) / Math.min(1, ratio);
  const room = (side: Rect): number => longSide(side.width - HOVER_MARGIN * 2, side.height - HOVER_MARGIN * 2);
  const least = longSide(shape.width, shape.height);
  const best = sidesAround(area, shown).reduce((a, b) => (room(b) > room(a) ? b : a));
  if (room(best) > least) return best;
  return room(area) > least ? area : null;
}

/**
 * The part of `area` a popover may be drawn in while a decision sheet is docked over it: the largest of the four sides
 * of the sheet. The sheet is a scene above the one whose cards are hovered, so a popover reaching under it loses its
 * text (#1687). The whole area when the sheet does not reach into it, or leaves no side to draw in.
 */
export function hoverRoomBeside(area: Rect, sheet: Rect): Rect {
  if (!clipHoverRect(sheet, area)) return area;
  let best: Rect | null = null;
  for (const side of sidesAround(area, sheet)) {
    if (side.width <= HOVER_MARGIN * 2 || side.height <= HOVER_MARGIN * 2) continue;
    if (!best || side.width * side.height > best.width * best.height) best = side;
  }
  return best ?? area;
}

/** The least of its wanted size a popover is shrunk to for staying off `avoid`; under it the card says too little. */
const HOVER_CLEAR_LEAST = 0.55;

/** The largest empty rectangles of `area` around every rect of `avoid`. */
function emptyRects(area: Rect, avoid: readonly Rect[]): readonly Rect[] {
  let free: Rect[] = [area];
  for (const one of avoid) {
    free = free.flatMap((room) =>
      clipHoverRect(one, room) ? sidesAround(room, one).filter((side) => side.width > 0 && side.height > 0) : [room],
    );
    // A room inside another offers nothing the other does not.
    free = free.filter(
      (room, i) => !free.some((other, j) => i !== j && holds(other, room) && (!holds(room, other) || j < i)),
    );
  }
  return free;
}

const holds = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/**
 * The part of `area` where a popover of the `wanted` size covers none of `avoid` (what a question asks the player to
 * press or read): the empty rectangle that shows it largest, the one nearest `near` (the card under the pointer) among
 * equals. Null when none shows it at a readable size: the popover then goes where it would have.
 */
export function hoverRoomClear(
  area: Rect,
  avoid: readonly Rect[],
  wanted: Size,
  near: Rect,
  margin: number = HOVER_MARGIN,
): Rect | null {
  const fit = (room: Rect): number =>
    Math.min(1, (room.width - margin * 2) / wanted.width, (room.height - margin * 2) / wanted.height);
  const apart = (room: Rect): number =>
    Math.hypot(
      Math.max(0, room.x - (near.x + near.width), near.x - (room.x + room.width)),
      Math.max(0, room.y - (near.y + near.height), near.y - (room.y + room.height)),
    );
  let best: { room: Rect; fit: number; apart: number } | null = null;
  for (const room of emptyRects(area, avoid)) {
    const found = { room, fit: fit(room), apart: apart(room) };
    if (found.fit < HOVER_CLEAR_LEAST) continue;
    if (!best || found.fit > best.fit || (found.fit === best.fit && found.apart < best.apart)) best = found;
  }
  return best?.room ?? null;
}

/**
 * The CSS `clip-path` that cuts a hover popover's rect out of a DOM text field, so the field stays in place and the
 * card shows over it (a DOM element draws above the canvas). Empty when the popover misses the field. The hole is in
 * percent of the field, so it holds whatever the canvas is scaled to.
 */
export function fieldClipPath(field: Rect, popover: Rect | null): string {
  if (!popover || field.width <= 0 || field.height <= 0) return "";
  const pct = (value: number, start: number, size: number): number =>
    Math.round(Math.max(0, Math.min(100, ((value - start) / size) * 100)) * 100) / 100;
  const left = pct(popover.x, field.x, field.width);
  const right = pct(popover.x + popover.width, field.x, field.width);
  const top = pct(popover.y, field.y, field.height);
  const bottom = pct(popover.y + popover.height, field.y, field.height);
  if (right <= left || bottom <= top) return "";
  // The outer box, then back to its corner and round the hole: evenodd leaves the hole unpainted.
  const hole = `${left}% ${top}%, ${right}% ${top}%, ${right}% ${bottom}%, ${left}% ${bottom}%, ${left}% ${top}%`;
  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${hole}, 0% 0%)`;
}

export interface HoverStateInput {
  readonly exhausted: boolean;
  /** `InspectModel.damageNote`: "3/5 damage" against a card's own threshold. */
  readonly damageNote: string | null;
  readonly damage: number;
  /** `InspectModel.threatNote`. */
  readonly threatNote: string | null;
  readonly threat: number;
  readonly counterNote: string | null;
  readonly statuses: StatusCounts;
  readonly attachments: number;
}

/** The state beside the popover card, one plain phrase each (never colour alone), in the order a player scans them. */
export function hoverStateLines(state: HoverStateInput): string[] {
  const lines: string[] = [];
  if (state.exhausted) lines.push("Exhausted");
  const damage = state.damageNote ?? (state.damage > 0 ? `${state.damage} damage` : null);
  if (damage) lines.push(damage);
  const threat = state.threatNote ?? (state.threat > 0 ? `${state.threat} threat` : null);
  if (threat) lines.push(threat);
  if (state.counterNote) lines.push(state.counterNote);
  for (const status of PIP_ORDER) {
    const count = statusesHeld(state.statuses, status);
    if (count === 0) continue;
    // Weakened and Empowered say what they will do, as their pips do ("Weakened (−1)").
    const bonus = STATUS_RULES[status].activationBonus;
    const change = bonus ? ` (${bonus > 0 ? "+" : "\u2212"}${count})` : "";
    const name = t(`choice.status.${status}`);
    lines.push(bonus ? `${name}${change}` : count > 1 ? `${name} ×${count}` : name);
  }
  if (state.attachments > 0) lines.push(`${state.attachments} attached`);
  return lines;
}
