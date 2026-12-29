/**
 * PEEK AT TABLE on the full-screen decision sheet (#231, the owner's follow-up: She-Hulk's "Do You Even Lift?" target
 * pick covered the table as the villain phase's decisions used to). The sheet steps aside for a compact banner (at the foot of
 * the screen unless the player moved it, #329) that keeps the question and a way back, and the table above it is the player's to look over, tabs and
 * all, until they go back to the decision.
 *
 * Pure: `scenes/choice.ts` draws into these rectangles. While a sheet is peeking, `choicePeeking()` says so, so the
 * Board's hover popover works over the table as it does beside a docked sheet (`scenes/board.ts`).
 */
import { t } from "../i18n/translate.js";
import { hit } from "../tokens.js";
import type { FormFactor, Rect } from "./layout.js";
import { peekBannerLayout, peekEdge, peekTopClear, type PeekBannerLayout, type PeekEdge } from "./peek-banner.js";

const INSET = 8;

export type ChoicePeekBannerLayout = PeekBannerLayout;

/**
 * The compact banner (#329, `view/peek-banner.ts`) at the player's chosen edge: the foot of the screen by default,
 * over the action bar, or under the title bar and tab rail at the top.
 */
export function choicePeekBannerLayout(
  viewport: Rect,
  formFactor: FormFactor,
  edge: PeekEdge = peekEdge(),
  /** Seats in a multi-seat game: the banner adds a row to switch whose side of the table shows (`view/seat-peek.ts`). */
  seatCount = 0,
  /** A panel of the table's the banner keeps clear of (the open game log, `peekTableDock`), or null. */
  docked: Rect | null = null,
): ChoicePeekBannerLayout {
  const phone = formFactor === "phone" || formFactor === "phoneLandscape";
  const screen = peekViewportClearOf(viewport, docked);
  const top = Math.max(screen.y, viewport.y + peekTopClear(viewport));
  const bottom = screen.y + screen.height - INSET;
  const area: Rect = {
    x: screen.x + INSET,
    y: top,
    width: Math.max(0, screen.width - INSET * 2),
    height: Math.max(0, bottom - top),
  };
  return peekBannerLayout(area, edge, phone, 720, seatCount);
}

/** The thumb strip PEEK AT TABLE takes under the sheet on a small screen: a full-size control and its gap. */
export const CHOICE_PEEK_STRIP = hit.target + 12;

/** PEEK AT TABLE's place in the sheet's title bar, at its right end (left of Back out when that is there too). */
export function choicePeekButtonRect(bar: Rect, rightEdge: number, phone: boolean): Rect {
  const width = phone ? 84 : 132;
  const height = Math.min(28, bar.height - 10);
  return { x: rightEdge - width, y: bar.y + (bar.height - height) / 2, width, height };
}

/** The peek control's label: short on a phone's narrow title bar. */
export function choicePeekLabel(phone: boolean): string {
  return t(phone ? "choice.peekShort" : "choice.peek");
}

let banner: Rect | null = null;

/**
 * Where the peeking sheet drew its banner, or null while it is not peeking: a scene above the table's, so the table's
 * hover popover keeps clear of it (#1687).
 */
export function setPeekBanner(rect: Rect | null): void {
  banner = rect;
}

export function peekBanner(): Rect | null {
  return banner;
}

/** True while the decision sheet has stepped aside for its banner. */
export function choicePeeking(): boolean {
  return banner !== null;
}

/**
 * The part of the screen the banner is laid out in, clear of a panel of the table's (the open game log). The log stays
 * shown while the sheet peeks (issue #1511), and a panel's DOM draws over the canvas, so a banner reaching under it would
 * lose its question and BACK. A panel docked down the right side (the long table) leaves the screen left of it; one
 * across the width (the log on a small screen) leaves the screen below it, where the hand and the action bar
 * are, at either edge the player picked.
 */
export function peekViewportClearOf(viewport: Rect, docked: Rect | null): Rect {
  if (!docked || docked.width <= 0 || docked.height <= 0) return viewport;
  const right = viewport.x + viewport.width;
  const bottom = viewport.y + viewport.height;
  if (docked.x > viewport.x + viewport.width / 2 && docked.x < right) {
    return { ...viewport, width: docked.x - viewport.x };
  }
  const below = docked.y + docked.height;
  if (below <= viewport.y || below >= bottom) return viewport;
  return { ...viewport, y: below, height: bottom - below };
}

/** A rect of the table's the Board sets on each draw and the decision sheet reads: listeners hear only real changes. */
function rectChannel(): {
  set(rect: Rect | null): void;
  get(): Rect | null;
  listen(listener: () => void): () => void;
} {
  let current: Rect | null = null;
  const listeners = new Set<() => void>();
  return {
    set(rect) {
      const same =
        rect === current ||
        (rect !== null &&
          current !== null &&
          rect.x === current.x &&
          rect.y === current.y &&
          rect.width === current.width &&
          rect.height === current.height);
      if (same) return;
      current = rect;
      for (const listener of [...listeners]) listener();
    },
    get: () => current,
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const tableDock = rectChannel();

/** The table's docked panel (the open game log), or null: the Board says so on each draw, the sheet's banner keeps clear of it. */
export function setPeekTableDock(rect: Rect | null): void {
  tableDock.set(rect);
}

export function peekTableDock(): Rect | null {
  return tableDock.get();
}

/** Calls `listener` whenever the table's docked panel opens, closes or moves; returns the unsubscribe. */
export function onPeekTableDockChange(listener: () => void): () => void {
  return tableDock.listen(listener);
}

const logLine = rectChannel();

/**
 * The title bar's log line as the Board last drew it, or null: a full decision sheet keeps its press over the line
 * (issue #1514). The line's width follows the room's chat button and watchers badge, so the sheet hears each change.
 */
export function setTableLogLine(rect: Rect | null): void {
  logLine.set(rect);
}

export function tableLogLine(): Rect | null {
  return logLine.get();
}

export function onTableLogLineChange(listener: () => void): () => void {
  return logLine.listen(listener);
}

/** COLLAPSE's place in the sheet's title bar, at its right end, when the sheet was EXPANDed out of a dock. */
export function choiceCollapseButtonRect(bar: Rect, rightEdge: number): Rect {
  const width = 104;
  const height = Math.min(28, bar.height - 10);
  return { x: rightEdge - width, y: bar.y + (bar.height - height) / 2, width, height };
}

export interface DefendHeaderControls {
  readonly peek: Rect | null;
  readonly collapse: Rect | null;
  /** The left edge of the controls, or null with none: the title and the authority tag stay clear of it. */
  readonly left: number | null;
}

/**
 * PEEK AT TABLE and COLLAPSE at the right end of the full-screen defend sheet's header, when the docked villain phase
 * offers them (#231). Vertically on the header's title line, which sits under its eyebrow.
 */
export function defendHeaderControls(
  header: Rect,
  offer: { readonly peek: boolean; readonly collapse: boolean; readonly phone: boolean },
): DefendHeaderControls {
  const height = Math.min(32, Math.max(24, header.height - 28));
  const y = header.y + header.height / 2 + 10 - height / 2;
  const peekWidth = offer.phone ? 84 : 132;
  const collapseWidth = offer.phone ? 92 : 104;
  let right = header.x + header.width - 12;
  let collapse: Rect | null = null;
  let peek: Rect | null = null;
  if (offer.collapse) {
    collapse = { x: right - collapseWidth, y, width: collapseWidth, height };
    right = collapse.x - 8;
  }
  if (offer.peek) {
    peek = { x: right - peekWidth, y, width: peekWidth, height };
    right = peek.x - 8;
  }
  return { peek, collapse, left: peek || collapse ? right + 8 : null };
}

/** What the log's key, or a press of the title bar's log line, does while a decision sheet is up (issue #1514). */
export type DecisionLogPress =
  /** The villain phase has the screen: its own log view (`BoardScene#toggleLog`). */
  | "phase"
  /** The sheet has no way to the table (a docked sheet, a defend or accuse sheet): nothing, the log would show nowhere. */
  | "none"
  /** Already peeking: the table's log opens or shuts beside the banner. */
  | "toggle"
  /** A full sheet: the table's log opens, and the sheet steps aside for it as PEEK AT TABLE does. */
  | "openAndPeek";

export function decisionLogPress(at: {
  readonly villainPhase: boolean;
  readonly canPeekTable: boolean;
  readonly peeking: boolean;
}): DecisionLogPress {
  if (at.villainPhase) return "phase";
  if (!at.canPeekTable) return "none";
  return at.peeking ? "toggle" : "openAndPeek";
}

/** How the table's log shut: by its own controls (its key, its line, CLOSE) or by a table tab picked over it. */
export type TableLogShut = "control" | "tab";

const tableLogShutListeners = new Set<(cause: TableLogShut) => void>();

/** The Board's log shut, said once its draw is done, so a listener may redraw the table again (issue #1514). */
export function noteTableLogShut(cause: TableLogShut): void {
  for (const listener of [...tableLogShutListeners]) listener(cause);
}

export function onTableLogShut(listener: (cause: TableLogShut) => void): () => void {
  tableLogShutListeners.add(listener);
  return () => tableLogShutListeners.delete(listener);
}

/**
 * The table's log shut while the sheet peeks: whether the decision comes back. Only a peek the log's key or line began,
 * and only when the log's own controls shut it: a table tab picked on a phone shuts the log too, and then the player
 * asked for that tab, so the peek stays and forgets the log (issue #1514).
 */
export function decisionAfterLogShut(at: {
  readonly peekForLog: boolean;
  readonly cause: TableLogShut;
}): "back" | "forget" | "stay" {
  if (!at.peekForLog) return "stay";
  return at.cause === "control" ? "back" : "forget";
}

/**
 * What a press on the decision's peek banner does while the table's log is open beside it (issue #1516). The log's card
 * names are stepped and opened as on the table (#1340): left / right step the marked name and Enter / A opens it while
 * no banner control has the focus, and Inspect / Y opens it wherever the focus is. The names are marked only while a key
 * or the pad drives the log (`marked`): on a log a click or a tap opened, the first arrow only marks the newest name
 * ("markCue"), as the table's log does when it takes the focus, while Enter / A and Inspect mark it and act at once.
 * Every other press, and these when a banner control is focused, stays the banner's own, so BACK and the seat buttons
 * are still reached. "sheet" also stands for the fallback when the log has nothing to mark, step to or open: the press
 * goes on to the banner.
 */
export type PeekLogPress = "markCue" | "stepCue" | "stepRow" | "openCue" | "inspectCue" | "sheet";

export function peekLogPress(at: {
  readonly peeking: boolean;
  readonly logOpen: boolean;
  readonly bannerFocused: boolean;
  readonly marked: boolean;
  /** The log is the new tables', whose rows up and down step between. */
  readonly rows: boolean;
  readonly intent: string;
}): PeekLogPress {
  if (!at.peeking || !at.logOpen) return "sheet";
  if (at.intent === "inspect") return "inspectCue";
  if (at.bannerFocused) return "sheet";
  if (at.intent === "left" || at.intent === "right") return at.marked ? "stepCue" : "markCue";
  if (at.rows && (at.intent === "up" || at.intent === "down")) return at.marked ? "stepRow" : "markCue";
  if (at.intent === "activate") return "openCue";
  return "sheet";
}

/**
 * A sideways step on the peek banner that finds no control that way (`stayed`: the spatial step kept the focus) gives
 * the controller back to the log's names beside it, as a step past the last name reached the banner (issue #1516). Not
 * Up or Down, which a one-row banner never leaves, and not while the log shows no name to mark: the focus stays put.
 */
export function bannerStepBackToLog(at: {
  readonly intent: string;
  readonly stayed: boolean;
  readonly logBeside: boolean;
  readonly nameInView: boolean;
}): boolean {
  return (at.intent === "left" || at.intent === "right") && at.stayed && at.logBeside && at.nameInView;
}
