/**
 * Where the villain phase sits against the table (the 2026-10-14 redesign, `artifacts/design-screenshots/villain-phase/`,
 * issues #117, #128, #129, #138).
 *
 * The old walkthrough covered the whole screen, so the table and the hand vanished exactly when the player had to
 * decide whether to spend a card on an interrupt. The redesign keeps them in view:
 *  - **rail** (desktop, D1/D2): the phase docks on the right, under the chrome band; the table and hand lay themselves
 *    out in what is left (`LayoutOptions.villainDock`).
 *  - **band** (tablet landscape, T1): the phase takes the villain band; the hero, play area and hand stay below.
 *    A table may ask for the rail there too, or for this same band along the foot of the screen
 *    (`TableLayout.villainPhase`): it is the table's to say where your side is.
 *  - **tab** (phone and tablet portrait, P1/P2/T2): the phase takes everything between the chrome and the hand, and its
 *    own buttons sit where the action bar is, at the thumb.
 *  - **peek** (P3): the player looks at the table while the phase waits; the phase keeps only a banner over the action
 *    bar with its decision and a way back.
 *  - **full**: the old full-screen panel, kept for "Show the table beside it" off (S1) and for the phone in landscape,
 *    which has no room beside or below the table.
 * The recap (D3/T3/P4) is always full screen.
 *
 * Pure: `scenes/board.ts` turns the request into rectangles off its own layout, and `scenes/villain-phase.ts` draws
 * into them.
 */
import {
  VILLAIN_LOW_DOCK,
  VILLAIN_OPEN_DOCK,
  VILLAIN_SHORT_DOCK,
  VILLAIN_SHORT_TABLE_DOCK,
  askingDockHeight,
} from "./loose-villain-panel-layout.js";
import { logDockWidthFor } from "./log-dock.js";
import { playSheetAnswering } from "./play-sheet.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { currentTableLayout } from "../table-layouts/index.js";
import {
  formFactorFor,
  isShortTable,
  scrollLayout,
  type BoardLayout,
  type LayoutOptions,
  type Rect,
} from "./layout.js";

export type VillainDockKind = "rail" | "band" | "tab" | "peek" | "full";

/** The docked shapes the Board lays itself out around; `full` needs nothing from it. */
export type VillainDockRequest = Exclude<VillainDockKind, "full">;

type Size = Pick<Rect, "width" | "height">;

/** The least a panel beside the table may leave it: with less, the minions are slivers and half the row is hidden. */
const BESIDE_TABLE_MIN = 520;

/** A page lower than this gives a lesson's villain phase the whole screen. */
const GUIDED_DOCK_MIN_HEIGHT = 600;

/**
 * Where the table in use has the phase dock; along the foot where the side it asks for would crowd it out. A short
 * table has no height to give for that, so there the layout's own answer stands.
 */
function askedOf(size: Size): "beside" | "foot" | null {
  const asked = currentTableLayout().villainPhase?.(formFactorFor(size.width, size.height), isShortTable(size)) ?? null;
  const crowded = size.width - villainDockWidthFor(size.width) < BESIDE_TABLE_MIN;
  return asked === "beside" && crowded && !isShortTable(size) ? "foot" : asked;
}

const isPhoneSize = (size: Size): boolean => {
  const formFactor = formFactorFor(size.width, size.height);
  return formFactor === "phone" || formFactor === "phoneLandscape";
};

export interface VillainPresentationInput {
  /** The game's own size, laid out: never the window's (couch mode). */
  readonly size: Size;
  /** S1 "Show the table beside it". */
  readonly dockTable: boolean;
  /** The recap is showing (the phase is over and has been read out). */
  readonly recap: boolean;
  /** The player is peeking at the table (P3), on a small screen. */
  readonly peeking: boolean;
  /** A lesson's guide stands beside the table: its panel has no room in a low dock. */
  readonly guided?: boolean;
}

export function villainPresentationFor(input: VillainPresentationInput): VillainDockKind {
  // The sheet of cards in play, asking a question, takes the player's half: a phase beside the table would leave the
  // villain and the schemes no room.
  if (input.recap || !input.dockTable || playSheetAnswering()) return "full";
  const asked = askedOf(input.size);
  // Nor is there room on a low page for a phase on one side of the table and the guide on the other.
  const crowdedByGuide = isLowDock(input.size) || (asked === "beside" && input.size.height < GUIDED_DOCK_MIN_HEIGHT);
  if (input.guided && crowdedByGuide) return "full";
  if (asked) return asked === "beside" ? "rail" : "band";
  switch (formFactorFor(input.size.width, input.size.height)) {
    case "desktop":
      return "rail";
    case "tabletLandscape":
      return "band";
    case "phone":
    case "tabletPortrait":
      return input.peeking ? "peek" : "tab";
    default:
      return "full";
  }
}

/**
 * A phone held sideways, or a landscape table whose phase docks along the foot: the dock is one low row, and has no
 * room to grow for a longer answer. Every landscape table is one at the Tablet density, however tall: its rows of
 * pictures are laid out over that one row, and what does not fit it takes the full screen, as on a phone.
 */
export const isLowDock = (size: Size): boolean =>
  size.width >= size.height && (size.height < 500 || !isPhoneSize(size)) && askedOf(size) === "foot";

const shortDockHeight = (viewport: Rect): number =>
  !isLowDock(viewport) ? VILLAIN_SHORT_DOCK : isPhoneSize(viewport) ? VILLAIN_LOW_DOCK : VILLAIN_SHORT_TABLE_DOCK;

/** An upright phone keeps both faces, the schemes and a row of enemies in sight over it. */
export const tallDockHeight = (viewport: Rect): number =>
  Math.min(540, Math.max(viewport.width < 600 ? 300 : 400, viewport.height * 0.45));

/** The `grow` that opens the short dock to read what it cut, with the table still whole above it. */
export const openDockGrow = (viewport: Rect): number => dockGrowFor(viewport, openDockHeight(viewport));

/** The `grow` that gives the short dock `height`, as far as its tallest. */
export const dockGrowFor = (viewport: Rect, height: number): number => {
  const low = shortDockHeight(viewport);
  return Math.min(1, Math.max(0, (height - low) / (tallDockHeight(viewport) - low)));
};

/** The height the dock along the foot holds on loose cards, for the screen and the step of the phase it was found on. */
export interface HeldDock {
  readonly width: number;
  readonly height: number;
  readonly step: number;
  readonly dock: number;
}

/** An upright phone: its dock is laid out for the usual two answers, and "All details" opens it to its tallest. */
const isNarrowUpright = (viewport: Rect): boolean => viewport.width < viewport.height && viewport.width < 600;

/**
 * The dock the table keeps room for, so it keeps still through a step: the usual size of this screen, or what the step
 * has needed (`needs`, a height), kept until the next step or another screen size.
 */
export const heldDockHeight = (viewport: Rect, held: HeldDock | null, step: number, needs: number): HeldDock => {
  const { width, height } = viewport;
  const kept = held && held.width === width && held.height === height && held.step === step ? held.dock : 0;
  const usual = isNarrowUpright(viewport) ? askingDockHeight(2) : 0;
  return { width, height, step, dock: Math.max(usual, kept, needs) };
};

/** How far "All details" opens the dock on loose cards. */
export const detailsDockHeight = (viewport: Rect): number =>
  isNarrowUpright(viewport) ? tallDockHeight(viewport) : openDockHeight(viewport);

/**
 * Less on a shorter tablet: any more and its villain mat has no room to show the scheme as a card. A phone held sideways
 * keeps what the table's two rows and the edge of the hand take over it, until the dock would open for nothing:
 * on a screen lower than 346 it opens all the same, and the table scrolls by what is missing.
 */
export const openDockHeight = (viewport: Rect): number =>
  isLowDock(viewport)
    ? isPhoneSize(viewport)
      ? Math.min(140, Math.max(120, viewport.height - 226))
      : VILLAIN_SHORT_DOCK
    : viewport.height >= 1100
      ? VILLAIN_OPEN_DOCK
      : 192;

/** What the band, `grow` (0..1) of the way to tall, asks of the table on this screen. */
export function villainBandOptions(viewport: Rect, grow: number): Pick<LayoutOptions, "villainBand" | "villainFoot"> {
  if (askedOf(viewport) !== "foot") return grow > 0 ? { villainBand: { tall: true, grow } } : {};
  // The short dock; it grows for what cannot be answered or read in it.
  const low = shortDockHeight(viewport);
  const tall = tallDockHeight(viewport);
  return { villainFoot: Math.round(low + (tall - low) * grow) };
}

/** The docked rail's width on desktop: about a third of the screen, as D1 draws it, within readable bounds. */
export function villainDockWidthFor(viewportWidth: number): number {
  return Math.round(Math.min(600, Math.max(440, viewportWidth * 0.33)));
}

/**
 * The rail's width while it is widened for a defend or the recap (B1/B2): about 53% of the window (760px at the 1440
 * reference, where the design draws it), so the table keeps the rest. A small laptop gives the table at least
 * `WIDE_DOCK_TABLE_MIN` px, or what its layout needs; an ultrawide caps the rail at `WIDE_DOCK_MAX` so the table gets the extra room. Never
 * narrower than the ordinary rail.
 */
export function villainWideDockWidthFor(viewportWidth: number): number {
  const proportional = Math.round(viewportWidth * WIDE_DOCK_SHARE);
  return Math.max(
    440,
    Math.min(WIDE_DOCK_MAX, proportional, viewportWidth - (currentTableLayout().narrowest ?? WIDE_DOCK_TABLE_MIN)),
  );
}

const WIDE_DOCK_SHARE = 0.528;
const WIDE_DOCK_MAX = 1100;
const WIDE_DOCK_TABLE_MIN = 600;

export interface VillainDockRects {
  /** Where the phase panel draws; null while peeking. */
  readonly panel: Rect | null;
  /**
   * Where the game log opens inside the phase: its panel, but as on the player's turn (up to the title bar, over a whole
   * small screen or as a column at the side of a larger one) where the phase docks along the foot, a few rows high
   * (#1803). A replay keeps to the panel, clear of its controls. Null while peeking.
   */
  readonly log: Rect | null;
  /** The thumb strip for the phase's own buttons on a small screen (the action bar's place); null elsewhere. */
  readonly footer: Rect | null;
  /**
   * The band the peek banner may use (P3): from under the chrome and the board's tab rail down to just above the
   * hand, so the hand and the action bar (the phase's own answer) stay clear (the owner found the first version, over
   * the action bar, covering the hand). The banner (`view/peek-banner.ts`) pins itself to the bottom or the top of it, as the player chose
   * (#329). Null outside peek.
   */
  readonly peekArea: Rect | null;
}

/**
 * Whether the tablet's band grows tall: for an answer that needs more height than its narration does. That is a docked
 * decision, several interrupts at once, or one with the cost warning over it (issue #1655).
 */
export function bandGrowsTall(needs: {
  readonly dockedDecision: boolean;
  readonly interruptOptions: number;
  readonly interruptWarning: boolean;
}): boolean {
  return needs.dockedDecision || needs.interruptOptions > 1 || needs.interruptWarning;
}

/**
 * The rectangles for `request`, read off the layout the Board drew with it (`rail` must have been laid out with
 * `villainDock: dockWidth`). The panel always starts under the chrome band, which stays the Board's.
 */
export function villainDockRects(
  request: VillainDockRequest,
  layout: BoardLayout,
  dockWidth: number,
  replay = false,
): VillainDockRects {
  const { viewport, zones } = layout;
  const { chrome, hand, actionBar } = zones;
  const top = chrome.y + chrome.height;
  const bottom = viewport.y + viewport.height;
  switch (request) {
    case "rail": {
      const panel = { x: viewport.x + viewport.width - dockWidth, y: top, width: dockWidth, height: bottom - top };
      return { panel, log: panel, footer: null, peekArea: null };
    }
    case "band": {
      const foot = layout.villainFoot;
      if (foot) {
        const width = layout.smallScreen ? foot.width : logDockWidthFor(viewport.width, layout.looseCards);
        const log = { x: foot.x + foot.width - width, y: top, width, height: foot.y + foot.height - top };
        return { panel: foot, log: replay ? foot : log, footer: null, peekArea: null };
      }
      // Down to the player band: the hero and the play area are what the player answers with.
      const playerTop = Math.min(zones.me?.y ?? bottom, zones.playArea?.y ?? bottom, hand.y);
      const left = Math.min(zones.me?.x ?? viewport.x, layout.tableWindow.x);
      const width = viewport.x + viewport.width - left;
      const panel = { x: left, y: top, width, height: Math.max(0, playerTop - 8 - top) };
      return { panel, log: panel, footer: null, peekArea: null };
    }
    case "tab":
    case "peek": {
      const { x, width, y: handTop } = hand;
      const bannerTop = layout.tableWindow.y + 8;
      const panel = request === "tab" ? { x, y: top, width, height: Math.max(0, handTop - top) } : null;
      return {
        panel,
        log: panel,
        footer: actionBar,
        peekArea:
          request === "peek"
            ? {
                x: x + 8,
                y: bannerTop,
                width: Math.max(0, width - 16),
                height: Math.max(0, handTop - 4 - bannerTop),
              }
            : null,
      };
    }
  }
}

/**
 * The rail's or the tall band's panel on a table laid out with `options`, before the phase asks for that shape. The
 * table may be scrolled (`scrollY`), which moves the hero row the band ends at.
 */
export function villainPanelOn(
  request: "rail" | "band",
  viewport: Rect,
  { villainDock: _dock, villainBand: _band, villainFoot: _foot, ...options }: LayoutOptions,
  scrollY: number,
  dockWidth: number,
): Rect | null {
  const shape = request === "rail" ? { villainDock: dockWidth } : villainBandOptions(viewport, 1);
  return villainDockRects(request, scrollLayout(boardLayout(viewport, { ...options, ...shape }), scrollY), dockWidth)
    .panel;
}

/**
 * Whether P / G ("confirm the open decision") presses the villain phase's forward button: only where the phase is docked
 * beside loose cards. Elsewhere it stays off Start and Continue.
 */
export const confirmKeyPressesPhase = (looseCards: boolean, presentation: string): boolean =>
  looseCards && (presentation === "rail" || presentation === "band");
