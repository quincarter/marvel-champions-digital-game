/**
 * Classic: today's table, and the one every other layout falls back to.
 *
 *  - `Board - Long Table` (desktop, tablet landscape): a villain band across the top, the player band under it, hand and
 *    action bar at the bottom.
 *  - `Board - Phone` (phones, tablet portrait): one zone at a time, chosen by a tab rail, with the hand and action bar
 *    fixed at the thumb on every tab.
 *
 * The two are shaped by orientation rather than by device: the long table spreads out and needs width, the tabbed one
 * stacks and needs height. A tablet in portrait is 768×1024, far closer to a phone's tall, narrow shape, and forcing it
 * through the long table gave it a main scheme too narrow to show its own card.
 */

import { hit } from "../../tokens.js";
import {
  actionBarHeight,
  CHROME_HEIGHT,
  formFactorFor,
  GUTTER,
  isSmallScreen,
  PHONE_LANDSCAPE_RAIL_WIDTH,
  scaledHand,
  scaleOf,
  widePanelWidthFor,
  type FormFactor,
  type LayoutOptions,
  type PhoneTab,
  type Rect,
} from "../../view/layout.js";
import type { PlacedZones, TableLayout, Zones } from "../table-layout.js";

export const classicLayout: TableLayout = {
  tabbed: isSmallScreen,
  place: ({ formFactor, area, viewport, options }) =>
    formFactor === "phoneLandscape"
      ? phoneLandscapeZones(area, options, viewport)
      : isSmallScreen(formFactor)
        ? phoneZones(area, options, viewport)
        : longTableZones(area, formFactor, options, viewport),
  // The whole table rises into place.
  enter(scene) {
    const camera = scene.cameras.main;
    camera.setAlpha(0).setScroll(0, -18);
    const rise = scene.tweens.add({ targets: camera, alpha: 1, scrollY: 0, duration: 360, ease: "Cubic.easeOut" });
    return () => {
      rise.remove();
      camera.setAlpha(1).setScroll(0, 0);
    };
  },
};

/**
 * `Board - Phone`: chrome, tab rail, one full-width zone, then the hand and the
 * action bar parked at the thumb. Content scrolls under the bar; the bar never
 * scrolls away and its contents never reorder between screens.
 *
 * Only the active tab's zones get a rectangle — every other tabbed zone is
 * null, which is the same "this layout doesn't show that zone" the long table
 * uses for `team` in a solo game. Handing them all the *same* rectangle, as an
 * earlier version did, meant the Board drew five zones on top of one another.
 *
 * Two tabs hold more than one zone, because on the table those things are one
 * thing: "Me" is the identity panel with the play area under it, and "Enemies"
 * carries the encounter deck and discard in a strip above the enemies.
 */
function phoneZones(viewport: Rect, options: LayoutOptions, fullViewport: Rect = viewport): PlacedZones {
  // A tablet in portrait uses this layout too, with its own gutters and chrome.
  const formFactor = formFactorFor(viewport.width, viewport.height);
  const gutter = GUTTER[formFactor];
  const chromeHeight = CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0);
  const tabsHeight = hit.target;
  const replayTop = options.replayBar ?? 0;
  const barHeight = replayTop > 0 ? 0 : actionBarHeight(formFactor);
  // Enough for one row of fanned cards plus its "HAND 5 · Deck 28" caption.
  const baseHandHeight = Math.min(230, Math.max(120, Math.round(viewport.height * 0.2)));
  const scale = scaleOf(options);
  const handHeight = scaledHand(baseHandHeight, scale, viewport.height, 0.26);
  const activeTab: PhoneTab = options.activeTab ?? "me";

  const chrome: Rect = { x: fullViewport.x, y: fullViewport.y, width: fullViewport.width, height: chromeHeight };
  const tabs: Rect = {
    x: viewport.x,
    y: chrome.y + chrome.height + replayTop,
    width: viewport.width,
    height: tabsHeight,
  };
  const actionBar: Rect = {
    x: viewport.x,
    y: viewport.y + viewport.height - barHeight,
    width: viewport.width,
    height: barHeight,
  };
  const hand: Rect = { x: viewport.x, y: actionBar.y - handHeight, width: viewport.width, height: handHeight };
  // As tall as the room between the tab row and the *unscaled* hand, times the card scale; the part past the window
  // scrolls. Not the log, which scrolls itself and holds no cards.
  const content: Rect = {
    x: viewport.x + gutter,
    y: tabs.y + tabs.height + gutter,
    width: viewport.width - gutter * 2,
    height:
      activeTab === "log"
        ? hand.y - (tabs.y + tabs.height) - gutter * 2
        : Math.round((actionBar.y - baseHandHeight - (tabs.y + tabs.height) - gutter * 2) * scale),
  };
  const tableWindow: Rect = {
    x: fullViewport.x,
    y: tabs.y + tabs.height,
    width: fullViewport.width,
    height: hand.y - (tabs.y + tabs.height),
  };

  // What the review handle sits beside, stopped short of it (#227, #1375).
  const beside: Rect = { ...content, width: content.width - (options.reviewHandle ?? 0) };

  /** The active tab's content rect, or null when that tab isn't showing. */
  const on = (tab: PhoneTab, rect: Rect = beside): Rect | null => (activeTab === tab ? rect : null);

  // "Me": identity above, play area below, split so the identity panel keeps
  // the proportions it has on the long table rather than filling the screen.
  const identityHeight = Math.round(content.height * 0.44);
  const me = on("me", { ...content, height: identityHeight });
  const playArea = on("me", {
    ...beside,
    y: content.y + identityHeight + gutter,
    height: content.height - identityHeight - gutter,
  });

  // "Enemies": a pile strip across the top, the enemies under it.
  const pileHeight = Math.min(Math.round(76 * scale), Math.round(content.height * 0.2));
  const encounter = on("enemies", { ...beside, height: pileHeight });
  const enemies = on("enemies", {
    ...beside,
    y: content.y + pileHeight + gutter,
    height: content.height - pileHeight - gutter,
  });

  return {
    zones: {
      chrome,
      tabs,
      threat: on("threat"),
      enemies,
      me,
      playArea,
      team: options.playerCount > 1 ? on("team") : null,
      encounter,
      log: on("log", content),
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: content.y + content.height + gutter - tableWindow.y,
  };
}

/**
 * A phone on its side. Still the tabbed board — the long table needs twice this height — but laid out for a
 * viewport that is wide and about 400 tall, where the portrait stack (chrome, tabs, content, hand, a two-row action
 * bar) leaves the content nothing:
 *
 * - the tab rail is a column down the left edge instead of a row, so it costs width, which there is plenty of;
 * - the action bar is the long table's single row;
 * - within a tab, what portrait stacks is set side by side: identity beside play area, piles beside enemies.
 *
 * Reported from play (2026-09-21): the long-table layout at this height drew the play area over the villain and
 * was "virtually unusable".
 */
function phoneLandscapeZones(viewport: Rect, options: LayoutOptions, fullViewport: Rect = viewport): PlacedZones {
  const gutter = GUTTER.phoneLandscape;
  const chromeHeight = CHROME_HEIGHT.phoneLandscape + (options.chromeExtra ?? 0);
  // The long table's single row: End turn beside the basic powers, tall enough for its 42px button.
  const barHeight = hit.primary;
  const railWidth = PHONE_LANDSCAPE_RAIL_WIDTH;
  const baseHandHeight = Math.min(150, Math.max(96, Math.round(viewport.height * 0.3)));
  const scale = scaleOf(options);
  const handHeight = scaledHand(baseHandHeight, scale, viewport.height, 0.34);
  const activeTab: PhoneTab = options.activeTab ?? "me";

  const chrome: Rect = { x: fullViewport.x, y: fullViewport.y, width: fullViewport.width, height: chromeHeight };
  const actionBar: Rect = {
    x: viewport.x,
    y: viewport.y + viewport.height - barHeight,
    width: viewport.width,
    height: barHeight,
  };
  const hand: Rect = {
    x: viewport.x + railWidth,
    y: actionBar.y - handHeight,
    width: viewport.width - railWidth,
    height: handHeight,
  };
  const tabs: Rect = {
    x: viewport.x,
    y: chrome.y + chrome.height,
    width: railWidth,
    height: actionBar.y - (chrome.y + chrome.height),
  };
  const content: Rect = {
    x: tabs.x + tabs.width + gutter,
    y: chrome.y + chrome.height + gutter,
    width: viewport.width - railWidth - gutter * 2,
    height:
      activeTab === "log"
        ? hand.y - (chrome.y + chrome.height) - gutter * 2
        : Math.round((actionBar.y - baseHandHeight - (chrome.y + chrome.height) - gutter * 2) * scale),
  };
  // Beside the pinned rail, which never sits under the scrolling content.
  const tableWindow: Rect = {
    x: tabs.x + tabs.width,
    y: chrome.y + chrome.height,
    width: viewport.width - railWidth,
    height: hand.y - (chrome.y + chrome.height),
  };

  // What the review handle sits beside, stopped short of it (#227, #1375).
  const beside: Rect = { ...content, width: content.width - (options.reviewHandle ?? 0) };
  const on = (tab: PhoneTab, rect: Rect = beside): Rect | null => (activeTab === tab ? rect : null);

  const identityWidth = Math.round(content.width * 0.42);
  const me = on("me", { ...content, width: identityWidth });
  const playArea = on("me", {
    ...content,
    x: content.x + identityWidth + gutter,
    width: content.width - identityWidth - gutter - (options.reviewHandle ?? 0),
  });

  const pileWidth = Math.min(150, Math.round(content.width * 0.2));
  const encounter = on("enemies", { ...content, width: pileWidth });
  const enemies = on("enemies", {
    ...content,
    x: content.x + pileWidth + gutter,
    width: beside.width - pileWidth - gutter,
  });

  return {
    zones: {
      chrome,
      tabs,
      threat: on("threat"),
      enemies,
      me,
      playArea,
      team: options.playerCount > 1 ? on("team") : null,
      encounter,
      log: on("log", content),
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: content.y + content.height + gutter - tableWindow.y,
  };
}

/**
 * `Board - Long Table`: a villain band (schemes left, villain and minions
 * center, encounter piles right), a player band (identity, play area, other
 * heroes), then hand and action bar.
 */
function longTableZones(
  viewport: Rect,
  formFactor: FormFactor,
  options: LayoutOptions,
  fullViewport: Rect = viewport,
): PlacedZones {
  const gutter = GUTTER[formFactor];
  const chromeHeight = CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0);
  const barHeight = actionBarHeight(formFactor);
  // `grow` (0..1) is how far the band has grown while it animates (`BoardScene.setVillainDock`); past half the row draws compact.
  const grow =
    formFactor === "tabletLandscape" && options.villainBand?.tall === true
      ? Math.min(1, Math.max(0, options.villainBand.grow ?? 1))
      : 0;
  // 220 is the 1440x900 hand. A viewport well past that (an ultrawide's 1440 rows) lets it grow with the screen, so a
  // hand card is not a thumbnail beside a play area card two and a half times its size.
  const usualHandHeight = Math.min(
    viewport.height > 1100 ? Math.min(380, Math.round(viewport.height * 0.24)) : 220,
    Math.max(150, Math.round(viewport.height * 0.24)),
  );
  // While the band is tall the hand gives up a third of its height: the panel is what the player is reading.
  const tallHandHeight = Math.max(120, Math.round(usualHandHeight * 0.65));
  const baseHandHeight = Math.round(usualHandHeight + (tallHandHeight - usualHandHeight) * grow);
  const scale = scaleOf(options);
  const handHeight = scaledHand(baseHandHeight, scale, viewport.height, 0.3);

  const chrome: Rect = { x: fullViewport.x, y: fullViewport.y, width: fullViewport.width, height: chromeHeight };
  const actionBar: Rect = {
    x: viewport.x,
    y: viewport.y + viewport.height - barHeight,
    width: viewport.width,
    height: barHeight,
  };
  const hand: Rect = { x: viewport.x, y: actionBar.y - handHeight, width: viewport.width, height: handHeight };

  const tableTop = chrome.y + chrome.height + gutter;
  // As tall as the room between the chrome and the *unscaled* hand, times the card scale; the part past the window scrolls.
  const tableHeight = Math.round((actionBar.y - baseHandHeight - tableTop - gutter) * scale);
  const tableWindow: Rect = {
    x: viewport.x,
    y: chrome.y + chrome.height,
    width: viewport.width,
    height: hand.y - (chrome.y + chrome.height),
  };
  // The villain band carries the taller content (villain panel plus a minion row).
  // A neutral strip (label, a wide card, the line under it: 104) joins the villain and a two-row environment grid
  // (136) in the band on a table too short for both at 52%; the player band gives up the difference.
  const neutralFloor = options.neutralArea ? Math.min(Math.round(tableHeight * 0.6), 104 + 8 + 136 + 22) : 0;
  // A tall docked villain band (TB1/TB2) leaves the player band one compact row: a mini identity, a thumbnail strip.
  const compactRow = grow >= 0.5;
  const compactHeight = Math.min(96, Math.max(72, Math.round(tableHeight * 0.17)));
  const normalVillainHeight = Math.max(Math.round(tableHeight * 0.52), neutralFloor);
  const villainHeight = Math.round(
    normalVillainHeight + (tableHeight - compactHeight - gutter - normalVillainHeight) * grow,
  );
  const playerTop = tableTop + villainHeight + gutter;
  const playerHeight = tableHeight - villainHeight - gutter;

  const left = viewport.x + gutter;
  const usable = viewport.width - gutter * 2;

  // Villain band: schemes · enemies · encounter piles.
  const encounterWidth = Math.round(Math.min(140, usable * 0.11));
  const schemesWidth = Math.round(usable * 0.3);
  const enemiesWidth = usable - schemesWidth - encounterWidth - gutter * 2;

  // Player band: identity · play area · other heroes (the strip only exists in multiplayer).
  const teamWidth = options.playerCount > 1 ? Math.round(Math.min(260, usable * 0.2)) : 0;
  // The identity column grows with the band, so its card is shown whole at the
  // band's height with a readable text column beside it. A fixed 24% column
  // was fine on the 1440×900 canvas, but a taller window (a maximized 16″
  // MacBook, a 1920×1080 display) made the band taller without making the
  // column wider, so the card either shrank to fit the width with dead panel
  // under it or, past a point, the slot read as card-shaped and cropped it.
  // Capped at 30% so the play area keeps most of the band; past that the
  // card simply doesn't fill the height, which is the lesser loss.
  const normalIdentityWidth = Math.min(
    Math.max(Math.min(300, usable * 0.24), widePanelWidthFor(tableHeight - normalVillainHeight - gutter)),
    usable * 0.3,
  );
  const identityWidth = Math.round(normalIdentityWidth + (Math.min(300, usable * 0.34) - normalIdentityWidth) * grow);
  // The review handle sits level with the player band at the table's right edge: the band stops short of it (#1375).
  const playAreaWidth =
    usable - identityWidth - teamWidth - gutter * (teamWidth > 0 ? 2 : 1) - (options.reviewHandle ?? 0);

  const zones: Zones = {
    chrome,
    tabs: null,
    threat: { x: left, y: tableTop, width: schemesWidth, height: villainHeight },
    enemies: { x: left + schemesWidth + gutter, y: tableTop, width: enemiesWidth, height: villainHeight },
    encounter: {
      x: left + schemesWidth + enemiesWidth + gutter * 2,
      y: tableTop,
      width: encounterWidth,
      height: villainHeight,
    },
    log: null,
    me: { x: left, y: playerTop, width: identityWidth, height: playerHeight },
    playArea: { x: left + identityWidth + gutter, y: playerTop, width: playAreaWidth, height: playerHeight },
    team:
      teamWidth > 0
        ? { x: left + identityWidth + playAreaWidth + gutter * 2, y: playerTop, width: teamWidth, height: playerHeight }
        : null,
    hand,
    actionBar,
  };
  return {
    zones,
    tableWindow,
    contentHeight: tableTop + tableHeight + gutter - tableWindow.y,
    ...(compactRow ? { compactPlayerRow: true } : {}),
  };
}
