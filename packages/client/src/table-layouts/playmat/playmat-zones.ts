/**
 * Where the cards lie on the two mats, from the design canvas (`Playmat-desktop`, `Playmat-tablet`,
 * `Playmat-tablet-tall`): the villain's mat above, the player's below, the hand between the buttons under them.
 */

import { VILLAIN_OPEN_DOCK, VILLAIN_SHORT_TABLE_DOCK } from "../../view/loose-villain-panel-layout.js";
import {
  CARD_ASPECT,
  CHROME_HEIGHT,
  isShortTable,
  scaledHand,
  scaleOf,
  type BoardLayout,
  type Rect,
} from "../../view/layout.js";
import { rectHull } from "../../view/rect-hull.js";
import { overReplay } from "../over-replay.js";
import type { PlacedZones, PlaceInput } from "../table-layout.js";
import { PHONE, uprightRows, type UprightMetrics } from "./phone-zones.js";

interface Spacing {
  /** Between a mat and the edge of the table, and between the two mats. */
  readonly edge: number;
  readonly between: number;
  /** Between a mat's edge and the cards on it. */
  readonly pad: number;
  /** Between two groups of cards on a mat. */
  readonly gap: number;
}

const WIDE: Spacing = { edge: 24, between: 14, pad: 16, gap: 18 };
const TABLET: Spacing = { edge: 16, between: 12, pad: 12, gap: 14 };

/** A tablet's cards are tiles of their pictures, closed stacks once crowded, and open into a row of their own. */
const UPRIGHT_TABLET: UprightMetrics = {
  ...TABLET,
  gap: 10,
  pilesWidth: 76,
  // A share of the width alone: a larger card size makes the rows taller, and must not narrow the schemes beside him.
  villainShare: 0.22,
  villainLeast: Number.POSITIVE_INFINITY,
  heroShare: 0.27,
  rows: [1.15, 1.05, 1.2, 1.1],
};
/** While a group is open the hand draws down, on a tablet held upright and one held sideways. */
const OPEN_HAND = { upright: 128, sideways: 112, lifted: 24 } as const;
/** An opened group's row, its heading included: a share of the screen's height, and less for cards lying sideways. */
const OPEN_ROW = { upright: 0.245, sideways: 0.3, lying: 0.76, min: 176, max: 300 } as const;
/** The short tiles over an opened group on a sideways tablet. */
const SHORT_ROW = { share: 0.17, min: 92, max: 124 } as const;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** The compact player row's height under a tall villain band. */
const COMPACT_ROW = { min: 72, max: 96 } as const;
const NEUTRAL_AREA_FLOOR = 270;
const ENEMIES_MIN_WIDTH = 48;
/** The narrowest a spread prompt box sets four choices in one row beside Cancel (`view/prompt-box-layout.ts`). */
const SPREAD_MIN_WIDTH = 720;
/**
 * The least the two mats of an upright table take together while a grown villain phase stands along its foot: no card
 * under 120 px tall. The table then scrolls, and what changes is brought into view.
 */
const DOCKED_TABLE_FLOOR = 690;

const cardWidth = (height: number): number => Math.round(height * CARD_ASPECT);

/** The hero's card stops widening at this much of its Standard width. */
const HERO_GROWTH = 1.25;

/**
 * The hero's card follows the Card size setting, out of the play area's room, while that keeps space for three full
 * cards of the same size beside it. The piles standing under the hero (held upright) widen with it.
 */
function widerHero(placed: PlacedZones, input: PlaceInput): PlacedZones {
  const { me, playArea, myPiles } = placed.zones;
  if (!me || !playArea || placed.compactPlayerRow) return placed;
  const { gap } = input.formFactor === "desktop" ? WIDE : TABLET;
  const right = playArea.x + playArea.width;
  const most = Math.floor((right - me.x - gap * 3) / 4);
  const scaled = Math.round(me.width * Math.min(HERO_GROWTH, scaleOf(input.options)));
  const width = Math.max(me.width, Math.min(scaled, cardWidth(me.height), most));
  const grown = width - me.width;
  const { opened } = placed;
  const beside = opened && opened.group !== "schemes" && opened.group !== "enemies";
  const zones = {
    ...placed.zones,
    me: { ...me, width },
    playArea: { ...playArea, x: playArea.x + grown, width: playArea.width - grown },
    ...(myPiles && myPiles.x === me.x ? { myPiles: { ...myPiles, width } } : {}),
  };
  const moved = beside && { ...opened.rect, x: opened.rect.x + grown, width: opened.rect.width - grown };
  return { ...placed, zones, ...(moved ? { opened: { group: opened.group, rect: moved } } : {}) };
}

/**
 * `place`, with every zone but the hero's (`widerHero`) as wide as it is at the Standard card size: a larger one makes the rows taller and the table
 * scroll. The villain, the hero and the piles would otherwise widen with their cards, and leave the rows beside them less.
 */
const standardWidths =
  (place: (input: PlaceInput) => PlacedZones) =>
  (input: PlaceInput): PlacedZones => {
    const placed = place(input);
    if (scaleOf(input.options) === 1) return placed;
    const { cardScale: _scale, ...options } = input.options;
    const standard: Readonly<Record<string, Rect | null | undefined>> = { ...place({ ...input, options }).zones };
    const zones = Object.fromEntries(
      Object.entries(placed.zones).map(([name, rect]) => {
        const as = standard[name];
        return [name, rect && as ? { ...rect, x: as.x, width: as.width } : rect];
      }),
    );
    return widerHero({ ...placed, zones: { ...placed.zones, ...zones } }, input);
  };

/** Whether this table may open a group out: a villain phase along its foot or grown over it leaves no room. */
const opens = ({ villainFoot, villainBand }: PlaceInput["options"]): boolean =>
  (villainFoot ?? 0) === 0 && !villainBand?.tall;

/**
 * The table held sideways or on a desktop: each mat one row of cards, the piles at its right end. A tablet's cards are
 * tiles, and a group opened out takes the foot of its own mat, under its neighbors as short ones.
 */
const wideRows = standardWidths(({ formFactor, area, viewport, options }) => {
  const { edge, between, pad, gap } = formFactor === "desktop" ? WIDE : TABLET;
  const scale = scaleOf(options);
  const chrome: Rect = { ...viewport, height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0) };
  const bottom = area.y + area.height;
  const baseHand = Math.min(area.height > 1100 ? 320 : 180, Math.max(136, Math.round(area.height * 0.18)));
  const tablet = formFactor === "tabletLandscape";
  const open = tablet && opens(options) ? (options.openGroup ?? null) : null;
  const fullHand = scaledHand(baseHand, scale, area.height, 0.3);
  const handHeight = open ? Math.min(fullHand, OPEN_HAND.sideways) : fullHand;

  // The buttons stand either side of the hand, so a wide table gives them more.
  const sideWidth = Math.round(Math.min(400, area.width * 0.28));
  const actionBar: Rect = {
    x: area.x + area.width - sideWidth,
    y: bottom - handHeight,
    width: sideWidth,
    height: handHeight,
  };
  const basics: Rect = { ...actionBar, x: area.x };
  const hand: Rect = { ...actionBar, x: area.x + sideWidth, width: area.width - sideWidth * 2 };

  // A screen too narrow for that beside the powers lets the box spread over them too.
  const reach = area.width - sideWidth >= SPREAD_MIN_WIDTH ? hand.x : area.x;

  const windowTop = chrome.y + chrome.height;
  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  // A card the keyboard holds up out of the drawn-down hand stays clear of the opened row.
  const underHand = open ? Math.min(baseHand, OPEN_HAND.sideways + OPEN_HAND.lifted) : baseHand;
  const tableHeight = Math.round((bottom - underHand - top - between / 2) * scale);

  // A tall docked villain phase leaves the player's mat one row of thumbnails, as it does any table.
  const grow = options.villainBand?.tall ? Math.min(1, Math.max(0, options.villainBand.grow ?? 1)) : 0;
  const compactHeight = Math.min(COMPACT_ROW.max, Math.max(COMPACT_ROW.min, Math.round(tableHeight * 0.17)));
  const usual = Math.max(
    Math.round((tableHeight - between) / 2),
    options.neutralArea ? Math.min(NEUTRAL_AREA_FLOOR, Math.round(tableHeight * 0.6)) : 0,
  );
  // An opened group: its row, under a short one for its mat's other cards. The other mat takes what is left.
  const short = clamp(Math.round(tableHeight * SHORT_ROW.share), SHORT_ROW.min, SHORT_ROW.max);
  const villainsOpen = open?.group === "schemes" || open?.group === "enemies";
  const openRow = open
    ? Math.round(
        clamp(viewport.height * OPEN_ROW.sideways, OPEN_ROW.min, OPEN_ROW.max) * (open.sideways ? OPEN_ROW.lying : 1),
      )
    : 0;
  const openMat = pad * 2 + short + gap / 2 + openRow;
  const closed = Math.round(usual + (tableHeight - compactHeight - between - usual) * grow);
  const villainMat = !open ? closed : villainsOpen ? openMat : tableHeight - openMat - between;
  const heroMat = tableHeight - villainMat - between;
  const compact = grow >= 0.5;

  const left = area.x + edge + pad;
  const right = area.x + area.width - edge - pad;
  const matRow = { y: top + pad, height: villainMat - pad * 2 };
  const villainRow = villainsOpen ? { ...matRow, height: short } : matRow;
  const pilesWidth = Math.min(cardWidth((matRow.height - 12) / 2), Math.max(36, Math.round((right - left) * 0.09)));
  const encounter: Rect = { x: right - pilesWidth, ...matRow, width: pilesWidth };
  // Over a villain phase along the foot, the room beside the villain is the minions': more of it as the phase slides in.
  const besideVillain = Math.round(90 * (1 - Math.min(1, (options.villainFoot ?? 0) / VILLAIN_SHORT_TABLE_DOCK)));
  const shownWidth = villainsOpen ? Math.round(short * 1.25) : cardWidth(villainRow.height) + besideVillain;
  // A tablet leaves the minions more of the row: they are the ones that crowd it.
  const villainWidth = Math.min(shownWidth, Math.round((right - left) * (tablet ? 0.18 : 0.24)));
  // Between docked panels the schemes give way first, so the enemies keep a readable strip.
  const threatRoom = encounter.x - left - villainWidth - gap * 3 - ENEMIES_MIN_WIDTH;
  // Over an opened group the short row is shared by what stays in it: the main scheme alone beside the minions while
  // the side schemes are out, and the schemes nearly all of it while the minions are.
  const emptied = open?.group === "enemies" && open.alone;
  const threatShare = !villainsOpen ? (tablet ? 0.36 : 0.42) : open?.group === "schemes" ? 0.34 : emptied ? 1 : 0.56;
  const threat: Rect = {
    x: left,
    ...villainRow,
    width: Math.min(threatRoom, Math.round((right - left) * threatShare)),
  };
  const villain: Rect = { x: threat.x + threat.width + gap, ...villainRow, width: villainWidth };
  const enemiesX = villain.x + villain.width + gap;
  const enemies: Rect = { x: enemiesX, ...villainRow, width: encounter.x - gap - enemiesX };

  const heroPad = compact ? 4 : pad;
  const heroRow = { y: top + villainMat + between + heroPad, height: heroMat - heroPad * 2 };
  // The other heroes' tags stand past the end of the player's mat, which the review handle also keeps clear of.
  const teamWidth = Math.round(Math.min((options.playerCount - 1) * 70, (right - left) * 0.2));
  const matRight = right - (options.reviewHandle ?? 0) - (teamWidth > 0 ? teamWidth + pad + between : 0);
  const team: Rect | null = teamWidth > 0 ? { x: matRight + pad + between, ...heroRow, width: teamWidth + pad } : null;
  // A mat grown for an opened group grows the group, not the hero beside it.
  const heroOpen = open !== null && !villainsOpen;
  const me: Rect = {
    x: left,
    ...heroRow,
    width: Math.round(Math.min(compact ? 200 : cardWidth(heroRow.height), (matRight - left) * (heroOpen ? 0.19 : 0.3))),
  };
  const myPiles: Rect | null = compact ? null : { x: matRight - pilesWidth, ...heroRow, width: pilesWidth };
  const playX = me.x + me.width + gap;
  const playWidth = (myPiles ? myPiles.x - gap : matRight) - playX;
  const playArea: Rect = { x: playX, ...heroRow, width: playWidth, ...(heroOpen ? { height: short } : {}) };
  const under = ({ y }: { readonly y: number }): number => y + short + gap / 2;
  const opened: Rect | null = !open
    ? null
    : villainsOpen
      ? { x: left, y: under(villainRow), width: encounter.x - gap - left, height: openRow }
      : { x: playX, y: under(heroRow), width: playWidth, height: openRow };

  return {
    zones: { chrome, tabs: null, threat, villain, enemies, encounter, me, playArea, myPiles, team, hand, actionBar },
    tableWindow,
    contentHeight: top + tableHeight + between / 2 - windowTop,
    looseCards: true,
    basics,
    // An open mode asks in the corner over Undo and End turn, as tall as the hand's band; a question with more choices
    // than that holds spreads over the hand, never up over the cards in play. A replay never asks.
    ...(options.replay || options.replayBar ? {} : { prompt: { ...actionBar, reach } }),
    ...(compact ? { compactPlayerRow: true } : {}),
    ...(tablet ? { pictureTiles: true } : {}),
    ...(tablet && opens(options) ? { opensGroups: true } : {}),
    ...(villainsOpen ? { schemesAcross: true } : {}),
    ...(open && opened ? { opened: { group: open.group, rect: opened } } : {}),
  };
});

export const wideZones = overReplay(wideRows);

/**
 * A tablet held upright: each mat as wide as the screen, two rows of tiles on each as on a phone, the hand over the
 * buttons. A group opened out takes a row of its own under its old one (`uprightRows`).
 */
const tallRows = ({ formFactor, area, viewport, options }: PlaceInput): PlacedZones => {
  const { between } = UPRIGHT_TABLET;
  const scale = scaleOf(options);
  const chrome: Rect = { ...viewport, height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0) };
  const bottom = area.y + area.height;
  // A replay's transport stands at the top and has no use for the buttons under the hand.
  // Neither has a replay: its strip has the foot, and the hero's own card carries the numbers.
  const barHeight = options.replayBar || options.replay ? 0 : 84;
  const baseHand = Math.min(260, Math.max(150, Math.round(area.height * 0.17)));
  const open = opens(options) ? (options.openGroup ?? null) : null;
  const fullHand = scaledHand(baseHand, scale, area.height, 0.3);
  const handHeight = open ? Math.min(fullHand, OPEN_HAND.upright) : fullHand;
  const basicsWidth = Math.round(area.width * 0.55);
  const basics: Rect = { x: area.x, y: bottom - barHeight, width: basicsWidth, height: barHeight };
  const actionBar: Rect = { ...basics, x: area.x + basicsWidth, width: area.width - basicsWidth };
  const hand: Rect = { x: area.x, y: actionBar.y - handHeight, width: area.width, height: handHeight };

  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const underHand = open ? Math.min(baseHand, OPEN_HAND.upright) : baseHand;
  const fits = Math.round((actionBar.y - underHand - top - between / 2) * scale);
  // The short dock, opened or not, leaves the whole table on screen; only a fully grown one makes it scroll.
  const tableHeight = (options.villainFoot ?? 0) > VILLAIN_OPEN_DOCK ? Math.max(DOCKED_TABLE_FLOOR, fits) : fits;
  const openRow = open
    ? Math.round(
        clamp(viewport.height * OPEN_ROW.upright, OPEN_ROW.min, OPEN_ROW.max) * (open.sideways ? OPEN_ROW.lying : 1),
      )
    : 0;

  return {
    ...uprightRows(UPRIGHT_TABLET, open, openRow, {
      top,
      height: tableHeight,
      area,
      teamHeight: options.playerCount > 1 ? 56 : 0,
      handle: options.reviewHandle ?? 0,
      fixed: { chrome, tabs: null, hand, actionBar },
    }),
    tableWindow,
    contentHeight: top + tableHeight + between / 2 - windowTop,
    looseCards: true,
    pictureTiles: true,
    ...(opens(options) ? { opensGroups: true } : {}),
    ...(options.replay ? {} : { basics }),
    // Held upright the corner is one row of buttons, so the box takes the whole row under the hand, where it lies
    // over no card (`view/prompt-box-layout.ts` sets a short wide box's words beside its buttons).
    ...(options.replay || options.replayBar ? {} : { prompt: { ...basics, width: area.width } }),
  };
};

export const tallZones = overReplay(tallRows);

/** The mat under `zones`, `pad` wider than them on every side; null when none of them is shown. */
function matUnder(zones: readonly (Rect | null)[], pad: number): Rect | null {
  const shown = zones.filter((zone) => zone !== null);
  if (shown.length === 0) return null;
  const { x, y, width, height } = rectHull(shown);
  return { x: x - pad, y: y - pad, width: width + pad * 2, height: height + pad * 2 };
}

/** The two mats under the cards as they lie now, scrolled with them. Null while an open log covers the table. */
export function matRects({ formFactor, viewport, zones, compactPlayerRow, opened }: BoardLayout): {
  readonly villain: Rect | null;
  readonly hero: Rect | null;
} {
  const phone = formFactor === "phone" || formFactor === "phoneLandscape" || isShortTable(viewport);
  const { pad } = phone ? PHONE : formFactor === "desktop" ? WIDE : TABLET;
  // The other heroes' tags lie on the player's mat where it is as wide as their row.
  const upright = phone || formFactor === "tabletPortrait";
  const villains = opened?.group === "schemes" || opened?.group === "enemies";
  return {
    villain: matUnder(
      [zones.threat, zones.villain, zones.enemies, zones.encounter, villains ? opened.rect : null],
      pad,
    ),
    hero: matUnder(
      [zones.me, zones.playArea, zones.myPiles, upright ? zones.team : null, opened && !villains ? opened.rect : null],
      compactPlayerRow ? 4 : pad,
    ),
  };
}
