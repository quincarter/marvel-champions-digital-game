import { environmentsInRow } from "../view/beside-schemes.js";
import {
  formFactorFor,
  GUTTER,
  isShortHeight,
  isShortTable,
  isSmallScreen,
  rectsOverlap,
  type BoardLayout,
  type LayoutOptions,
  type Rect,
  type Zones,
} from "../view/layout.js";
import { currentTableLayout, tableLayoutInUse } from "./index.js";
import { heldLayoutOptions } from "./stored-options.js";

/** The zones `options` lays out at the Standard card size: what a table of loose cards measures larger cards against. */
export const standardZonesOf = (viewport: Rect, options: LayoutOptions, layout: BoardLayout): BoardLayout["zones"] =>
  layout.looseCards && (options.cardScale ?? 1) !== 1
    ? boardLayout(viewport, { ...options, cardScale: 1 }).zones
    : layout.zones;

/** The Card size the table's drawers go by (`BoardLayout.tableScale`), with `cardScale` the one set. */
export const tableScaleOf = (layout: Pick<BoardLayout, "tableScale">, cardScale: number): number =>
  layout.tableScale ?? cardScale;

/** `viewport` with a rail's width carved off its `side` edge, for every zone below it to lay out in. */
function insetForRail(viewport: Rect, rail: { readonly side: "left" | "right"; readonly width: number }): Rect {
  const width = Math.max(0, viewport.width - rail.width);
  const x = rail.side === "left" ? viewport.x + rail.width : viewport.x;
  return { x, y: viewport.y, width, height: viewport.height };
}

/**
 * On a small screen the open log or mission card takes the table's place, tabs or no tabs, so nothing under it is drawn
 * or takes a press. What is pinned around the table (title bar, tabs, hand, action bar) stays.
 */
const NO_TABLE = {
  threat: null,
  enemies: null,
  me: null,
  playArea: null,
  team: null,
  encounter: null,
  myPiles: null,
  villain: null,
} as const;

const inset = (rect: Rect, by: number): Rect => ({
  x: rect.x + by,
  y: rect.y + by,
  width: rect.width - by * 2,
  height: rect.height - by * 2,
});

/** Where every zone sits on this screen, as the table layout in use places them. */
export function boardLayout(viewport: Rect, options: LayoutOptions): BoardLayout {
  const table = currentTableLayout();
  const formFactor = formFactorFor(viewport.width, viewport.height);
  // The rail sits *under* the chrome band, matching the design canvases (D01/D02, T02): the top bar
  // ("RD1 · PLAYER/VILLAIN · MENU") always spans the full screen, and only the content below it — schemes,
  // enemies, the identity panel and so on — narrows to make room. So `chrome` is always laid out against the
  // real, full-width `viewport`; every other zone gets the inset one.
  const railed = options.guideRail ? insetForRail(viewport, options.guideRail) : viewport;
  const area = options.villainDock ? insetForRail(railed, { side: "right", width: options.villainDock }) : railed;
  const foot = options.villainFoot ?? 0;
  const smallScreen = isSmallScreen(formFactor);
  const { activeTab, ...rest } = options;
  const panelOpen = smallScreen && activeTab === "log";
  const stored = heldLayoutOptions(tableLayoutInUse());
  const placeWith = (asked: typeof rest) =>
    table.place({
      formFactor,
      viewport,
      area: foot > 0 ? { ...area, height: area.height - foot } : area,
      options: activeTab && activeTab !== "log" ? { ...asked, activeTab } : asked,
      ...(stored ? { stored } : {}),
    });
  let placed = placeWith(rest);
  // Environments opened out of the villain's row, of which the schemes now take every one, have no row to lie in.
  const { openGroup, villainRow } = rest;
  const threat = placed.zones.threat;
  if (openGroup?.group === "environments" && villainRow && threat && placed.looseCards) {
    const look = { across: placed.schemesAcross === true, shares: placed.pictureTiles === true };
    if (environmentsInRow(villainRow, threat, look) === 0) {
      const { openGroup: _shut, ...shut } = rest;
      placed = placeWith(shut);
    }
  }
  const { tableWindow } = placed;
  const tabbed = placed.zones.tabs !== null;
  const zones: Zones = panelOpen
    ? { ...placed.zones, ...NO_TABLE, log: inset(tableWindow, GUTTER[formFactor]) }
    : { myPiles: null, villain: null, ...placed.zones, log: null };
  const { hand, actionBar } = zones;
  // A tablet's tiles leave its prompts and buttons where a tablet has them.
  const foots =
    (formFactor === "phone" || formFactor === "phoneLandscape" || isShortTable(viewport)) &&
    placed.pictureTiles &&
    !placed.prompt &&
    hand;
  const footBox: Rect = { ...area, y: actionBar.y, height: actionBar.height };
  const corner = placed.prompt ?? (foots ? footBox : null);
  const contentHeight = panelOpen ? tableWindow.height : placed.contentHeight;
  return {
    formFactor,
    viewport,
    zones,
    tabbed,
    smallScreen,
    activeTab: tabbed ? (options.activeTab ?? "me") : null,
    tableWindow,
    contentHeight,
    maxScroll: Math.max(0, contentHeight - tableWindow.height),
    scrollY: 0,
    ...(placed.compactPlayerRow ? { compactPlayerRow: true } : {}),
    ...(foot > 0 ? { villainFoot: { ...area, y: area.y + area.height - foot, height: foot } } : {}),
    ...(placed.looseCards ? { looseCards: true } : {}),
    ...(placed.pictureTiles ? { pictureTiles: true } : {}),
    ...(placed.pictureTiles && isShortHeight(viewport) ? { lowTable: true } : {}),
    ...(placed.schemesAcross ? { schemesAcross: true } : {}),
    ...(placed.teamStacked ? { teamStacked: true } : {}),
    ...(placed.tableScale !== undefined ? { tableScale: placed.tableScale } : {}),
    // Drawn with `me` and `enemies`, which an open log on a small screen takes the place of.
    ...(placed.sides && !panelOpen ? { sides: placed.sides } : {}),
    ...(placed.talk && !panelOpen ? { talk: placed.talk } : {}),
    ...(placed.warnings && !panelOpen ? { warnings: placed.warnings } : {}),
    ...(placed.questionKeepClear ? { questionKeepClear: placed.questionKeepClear } : {}),
    // On a phone they stand beside the bar, clear of the log.
    ...(placed.basics && !(panelOpen && rectsOverlap(placed.basics, tableWindow)) ? { basics: placed.basics } : {}),
    ...(placed.prompt && !panelOpen ? { prompt: placed.prompt } : {}),
    ...(foots && !panelOpen ? { targetFoot: { box: footBox, cap: actionBar.y + actionBar.height - hand.y } } : {}),
    ...(placed.looseCards && corner ? { askedCorner: { corner, foot: !placed.prompt } } : {}),
    ...(placed.playSheet && !panelOpen ? { playSheet: placed.playSheet } : {}),
    ...(placed.cardGroups && !panelOpen ? { cardGroups: placed.cardGroups } : {}),
    ...(placed.opened && !panelOpen ? { opened: placed.opened } : {}),
    ...(placed.minions && !panelOpen ? { minions: placed.minions } : {}),
  };
}
