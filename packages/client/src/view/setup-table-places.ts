/**
 * What setup adds over a table of loose cards (#659), and where: the opening hand held large enough to read, the panel
 * with its choice (or the step being done) under it, which also says where the other seats stand.
 */

import { CARD_ASPECT, formFactorFor, type Rect } from "./layout.js";

const EDGE = 16;
const GAP = 8;
const PANEL = { width: 660, height: 150 } as const;
/** A card narrower than this in one row goes to two. */
const READABLE = 96;
/** The same with larger cards chosen, times how much larger. */
const READABLE_LARGER = 100;
const WIDEST = 170;
/** The panel's line of other seats, each by name with where it stands. */
export const SEAT_LINE = 30;
/** From this width the hero's card and the piles stay clear beside the hand. */
const WIDE = 1000;

const PHONE_EDGE = 12;
const PHONE_LINK = { width: 84, height: 36 } as const;
const PHONE_COMMIT = 44;
/** The strip's steps along its top edge, and the room under them. */
const PHONE_PIPS = 16;

/** Where the table itself is a phone's, the panel is a strip along the bottom edge. */
export const isPhoneSetup = (viewport: Rect): boolean =>
  formFactorFor(viewport.width, viewport.height).startsWith("phone");

/** `asking`: the panel holds the mulligan's words and buttons, not only the step being done. */
export function setupPanelRect(viewport: Rect, others: number, asking = true): Rect {
  const seats = others > 0 ? SEAT_LINE : 0;
  if (isPhoneSetup(viewport)) {
    const across = viewport.width > viewport.height;
    const height = PHONE_PIPS + seats + PHONE_LINK.height + (asking ? PHONE_COMMIT + (across ? 14 : 50) : 18);
    return { x: viewport.x, y: viewport.y + viewport.height - height, width: viewport.width, height };
  }
  const width = Math.min(PANEL.width, viewport.width - EDGE * 2);
  const height = PANEL.height + seats;
  return {
    x: viewport.x + Math.round((viewport.width - width) / 2),
    y: viewport.y + viewport.height - height - EDGE,
    width,
    height,
  };
}

export interface SetupPanelParts {
  /** The steps' own line. */
  readonly pips: Rect;
  readonly seats: Rect | null;
  readonly title: Rect;
  readonly words: Rect;
  readonly wordLines: number;
  readonly links: readonly Rect[];
  readonly commit: Rect;
}

/** Where everything on the panel sits. */
export function setupPanelParts(
  panel: Rect,
  viewport: Rect,
  others: number,
  links: number,
  asking: boolean,
): SetupPanelParts {
  const phone = isPhoneSetup(viewport);
  const pad = phone ? PHONE_EDGE : 16;
  const left = panel.x + pad;
  const inner = panel.width - pad * 2;
  const seats = others > 0 ? SEAT_LINE : 0;
  if (!phone) {
    const top = panel.y + seats;
    const width = Math.min(148, inner / 4);
    const titleWidth = inner - links * (width + 6);
    return {
      pips: { x: left, y: panel.y + 10, width: inner, height: 6 },
      seats: seats > 0 ? { x: left, y: panel.y + 22, width: inner, height: 24 } : null,
      title: { x: left, y: top + 24, width: titleWidth, height: 32 },
      words: { x: left, y: top + 58, width: asking ? inner : titleWidth, height: asking ? 36 : 54 },
      wordLines: asking ? 2 : 3,
      links: Array.from({ length: links }, (_, i) => ({
        x: panel.x + panel.width - 12 - (links - i) * (width + 6) + 6,
        y: top + 24,
        width,
        height: 32,
      })),
      commit: { x: left, y: panel.y + panel.height - 52, width: inner, height: 40 },
    };
  }
  const across = viewport.width > viewport.height;
  const top = panel.y + PHONE_PIPS + seats;
  const titleWidth = inner - links * (PHONE_LINK.width + 6);
  const commitWidth = across ? Math.round(inner * 0.58) : inner;
  const commit = {
    x: left,
    y: panel.y + panel.height - PHONE_COMMIT - 8,
    width: commitWidth,
    height: PHONE_COMMIT,
  };
  return {
    pips: { x: left, y: panel.y + 6, width: inner, height: 4 },
    seats: seats > 0 ? { x: left, y: panel.y + 16, width: inner, height: 24 } : null,
    title: { x: left, y: top, width: titleWidth, height: asking ? PHONE_LINK.height : 20 },
    words: !asking
      ? { x: left, y: top + 20, width: titleWidth, height: 30 }
      : across
        ? { x: left + commitWidth + 8, y: commit.y, width: inner - commitWidth - 8, height: PHONE_COMMIT }
        : { x: left, y: top + PHONE_LINK.height + 4, width: inner, height: 36 },
    wordLines: asking ? (across ? 3 : 2) : 2,
    links: Array.from({ length: links }, (_, i) => ({
      x: panel.x + panel.width - pad - (links - i) * (PHONE_LINK.width + 6) + 6,
      y: top,
      ...PHONE_LINK,
    })),
    commit,
  };
}

export interface MulliganPlaces {
  readonly cards: readonly Rect[];
  /** The panel with the mulligan on it, which the cards keep clear of from the start. */
  readonly panel: Rect;
}

export function mulliganPlaces(input: {
  readonly viewport: Rect;
  /** The hero's own card on the table, and the player's piles, where the hand keeps clear of them. */
  readonly hero: Rect | null;
  readonly piles: Rect | null;
  readonly count: number;
  readonly others: number;
  /** The Card size setting's factor. */
  readonly cardScale?: number;
  /** A span the cards keep to whatever it costs them in size: two rows of it before they cover what stands beside. */
  readonly keep?: { readonly left: number; readonly right: number } | null;
}): MulliganPlaces {
  const { viewport, hero, piles, count, others } = input;
  const scale = Math.max(1, input.cardScale ?? 1);
  const panel = setupPanelRect(viewport, others);
  const phone = isPhoneSetup(viewport);
  const edge = phone ? 8 : EDGE;
  const wide = viewport.width >= WIDE;
  const full = { left: viewport.x + edge, right: viewport.x + viewport.width - edge };
  const between = {
    left: wide && hero ? Math.max(full.left, hero.x + hero.width + EDGE) : full.left,
    right: wide && piles && piles.x > viewport.x + viewport.width / 2 ? piles.x - EDGE : full.right,
  };
  // One readable row comes before keeping the hero and the piles clear while the choice is open. Larger cards were
  // asked for, so there the hand stays between them only where it loses nothing by it.
  const readable = scale > 1 ? READABLE_LARGER * scale : READABLE;
  const least = scale > 1 ? WIDEST * scale : READABLE;
  const fits = count * least + (count - 1) * GAP <= between.right - between.left;
  const { left, right } = input.keep ?? (fits ? between : full);
  const width = Math.max(1, right - left);
  const bottom = panel.y - 12;
  // The hand keeps to the player's half of the table and under the top bar; a phone held sideways has no lower half.
  const above = phone && viewport.width > viewport.height ? 0.12 : 0.3;
  const room = bottom - (viewport.y + Math.round(viewport.height * above));

  const fit = (rows: number): { rows: number; perRow: number; width: number } => {
    const perRow = Math.max(1, Math.ceil(count / rows));
    const byWidth = (width - GAP * (perRow - 1)) / perRow;
    const byHeight = ((room - GAP * (rows - 1)) / rows) * CARD_ASPECT;
    return { rows, perRow, width: Math.floor(Math.max(1, Math.min(WIDEST * scale, byWidth, byHeight))) };
  };
  const one = fit(1);
  const two = fit(2);
  const chosen = one.width >= readable || count <= 3 || one.width >= two.width ? one : two;
  const height = Math.round(chosen.width / CARD_ASPECT);
  const top = bottom - chosen.rows * height - (chosen.rows - 1) * GAP;
  const cards = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / chosen.perRow);
    const inRow = Math.min(chosen.perRow, count - row * chosen.perRow);
    const rowWidth = inRow * chosen.width + (inRow - 1) * GAP;
    return {
      x: Math.round(left + (width - rowWidth) / 2) + (i % chosen.perRow) * (chosen.width + GAP),
      y: top + row * (height + GAP),
      width: chosen.width,
      height,
    };
  });

  return { cards, panel };
}
