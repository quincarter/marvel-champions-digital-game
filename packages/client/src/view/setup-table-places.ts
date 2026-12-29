/**
 * The panel setup lays over a table of loose cards (#659): the step being done, which also says where the other seats
 * stand. A pick made from the hand asks on it too (`held-hand.ts`). The mulligan's own places are
 * `opening-hand-places.ts`.
 */

import { formFactorFor, type Rect } from "./layout.js";

const EDGE = 16;
const PANEL = { width: 660, height: 150 } as const;
/** The panel's line of other seats, each by name with where it stands. */
export const SEAT_LINE = 30;

const PHONE_EDGE = 12;
const PHONE_LINK = { width: 84, height: 36 } as const;
const PHONE_COMMIT = 44;
/** The strip's steps along its top edge, and the room under them. */
const PHONE_PIPS = 16;

/** Where the table itself is a phone's, the panel is a strip along the bottom edge. */
export const isPhoneSetup = (viewport: Rect): boolean =>
  formFactorFor(viewport.width, viewport.height).startsWith("phone");

/** The panel that asks: words and buttons of its own, for a pick from the hand. */
export const setupPanelRect = (viewport: Rect): Rect => panelRect(viewport, 0, true);

/** The panel that only says the step being done, with the other seats' line at a table of several. */
export const setupStepPanelRect = (viewport: Rect, others: number): Rect => panelRect(viewport, others, false);

function panelRect(viewport: Rect, others: number, asking: boolean): Rect {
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

/** Where everything on the asking panel sits. */
export const setupPanelParts = (panel: Rect, viewport: Rect, links: number): SetupPanelParts =>
  panelParts(panel, viewport, 0, links, true);

/** Where everything on the step panel sits. */
export const setupStepPanelParts = (panel: Rect, viewport: Rect, others: number, links: number): SetupPanelParts =>
  panelParts(panel, viewport, others, links, false);

function panelParts(panel: Rect, viewport: Rect, others: number, links: number, asking: boolean): SetupPanelParts {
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
      // Under the buttons, so they have the panel's whole width: a narrow panel has little beside them.
      words: { x: left, y: top + 58, width: inner, height: asking ? 36 : 54 },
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
