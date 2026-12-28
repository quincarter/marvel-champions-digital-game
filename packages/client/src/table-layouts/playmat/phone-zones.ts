/**
 * The two mats on a phone, from the drawings (`Playmat-pixel`, `Playmat-se`, `Playmat-se-side`): every zone on screen at
 * once and no tabs. Held upright the villain's mat lies over the player's, with the hand and one row of buttons under
 * them; held sideways the mats stand side by side, the villain's on the left. A short table (`isShortTable`) lies as a
 * phone held sideways does, with more room.
 */

import { CARD_ASPECT, CHROME_HEIGHT, isShortTable, scaledHand, scaleOf, type Rect } from "../../view/layout.js";
import type { OpenGroup } from "../../view/open-group.js";
import { overReplay } from "../over-replay.js";
import {
  isReplay,
  isSideways,
  PHONE_BAR as BAR,
  PHONE_TEAM_ROW as TEAM_ROW,
  phoneHand,
  uprightBarHeight,
} from "../phone-shape.js";
import type { PlacedZones, PlaceInput } from "../table-layout.js";

/** Between a mat and the edge of the screen, between the mats, from a mat's edge to its cards, and between those. */
export const PHONE = { edge: 6, between: 6, pad: 6, gap: 6 } as const;

/** Held sideways the teammates stand in a column at the end of the hero's mat: a row would leave its cards no height. */
const TEAM_COLUMN = { one: 62, more: 100 } as const;
/** The title bar on one row, on a phone too small to be told from an upright one by its width (667 by 375) as well. */
const SIDEWAYS_CHROME = CHROME_HEIGHT.phoneLandscape;
/** The hand over a short table's docked villain phase. */
const DOCKED_HAND = 84;
/** Under this the two mats no longer fit their rows, and the table scrolls. */
const TABLE_FLOOR = { upright: 400, sideways: 216 } as const;
/**
 * While the villain phase or a replay's controls stand under the table, they may squeeze the mats this far first. So may
 * the hand, which is what the Card size setting grows on a phone: a table that scrolled for it would put the hero's or
 * the minions' health out of sight.
 */
const SQUEEZED_FLOOR = { upright: 290, sideways: 158 } as const;

/** While a group is open, the hand on an iPhone SE's height and what a taller phone adds to it. */
const OPEN_HAND = { low: 56, more: 28 } as const;
/** An opened group's row with its heading, the same way, and its height for cards that lie sideways. */
const OPEN_ROW = { low: 142, more: 54, sideways: { low: 116, more: 34 }, heading: 18 } as const;
/** The least the other rows, their mats' edges and the gaps between them take beside it. */
const OPEN_KEEP = 230;

function openRowHeight({ sideways: wide }: OpenGroup, tall: number): number {
  const { low, more } = wide ? OPEN_ROW.sideways : OPEN_ROW;
  return Math.round(low + more * tall) + OPEN_ROW.heading;
}

/** What an upright table's four rows are built from: a tablet held upright takes the same arrangement, larger. */
export interface UprightMetrics {
  readonly edge: number;
  readonly between: number;
  readonly pad: number;
  readonly gap: number;
  /** The piles at the end of the minions' row and of the last one. */
  readonly pilesWidth: number;
  /** The villain's and the hero's widths, as shares of the mat's, and the least the villain takes. */
  readonly villainShare: number;
  readonly villainLeast: number;
  readonly heroShare: number;
  /** The four rows' heights beside one another: the schemes', the minions', the hero's and the rest's. */
  readonly rows: readonly [number, number, number, number];
}

const PHONE_ROWS: UprightMetrics = {
  ...PHONE,
  pilesWidth: 48,
  villainShare: 0.31,
  villainLeast: 84,
  heroShare: 0.33,
  rows: [1.25, 1.05, 1.25, 0.95],
};
/** Upright: under this the player's two piles cannot stand one over the other and still be read. */
const PILES_STACK = 60;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const phoneZones = overReplay(
  (input) => (isSideways(input.viewport) ? sideways(input) : upright(input)),
  ({ viewport }) => isSideways(viewport),
);

function upright({ area, viewport, options }: PlaceInput): PlacedZones {
  const { edge, between, pad, gap } = PHONE;
  const scale = scaleOf(options);
  const squeezed = scale > 1 || (options.villainFoot ?? 0) > 0 || isReplay(options);
  const chrome: Rect = { ...viewport, height: uprightBarHeight(options) };
  const bottom = area.y + area.height;
  // A replay watched has no use for the buttons: its transport stands at the top, or takes this strip. Nor has the
  // villain phase, whose dock brings its own: it rises over their row before it lifts the hand.
  const barHeight = isReplay(options) ? 0 : Math.max(0, BAR.upright - (options.villainFoot ?? 0));
  // The powers and Flip in the left half of the row, Undo and End turn in the right.
  const basicsWidth = Math.round(area.width * 0.5);
  const basics: Rect = { x: area.x + edge, y: bottom - barHeight, width: basicsWidth - edge, height: barHeight };
  const actionBar: Rect = {
    x: area.x + basicsWidth,
    y: bottom - barHeight,
    width: area.width - basicsWidth,
    height: barHeight,
  };
  // The villain phase at the foot has no height to spare for an opened group.
  const open = (options.villainFoot ?? 0) > 0 ? null : (options.openGroup ?? null);
  const tall = clamp((viewport.height - 667) / 257, 0, 1);
  const fullHand = scaledHand(phoneHand(viewport), scale, area.height, 0.3);
  const handHeight = open ? Math.min(fullHand, Math.round(OPEN_HAND.low + OPEN_HAND.more * tall)) : fullHand;
  const hand: Rect = { x: area.x, y: actionBar.y - handHeight, width: area.width, height: handHeight };

  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const teamHeight = options.playerCount > 1 ? TEAM_ROW : 0;
  const teamRoom = teamHeight > 0 ? teamHeight + gap : 0;
  const floor = squeezed ? SQUEEZED_FLOOR.upright : TABLE_FLOOR.upright;
  const openRow = open ? openRowHeight(open, tall) : 0;
  const tableHeight = Math.max(tableWindow.height - between, open ? openRow + OPEN_KEEP + teamRoom : floor + teamRoom);

  if (open)
    return {
      ...uprightRows(PHONE_ROWS, open, openRow, {
        top,
        height: tableHeight,
        area,
        teamHeight,
        handle: options.reviewHandle ?? 0,
        fixed: { chrome, tabs: null, hand, actionBar },
      }),
      tableWindow,
      contentHeight: tableHeight + between,
      looseCards: true,
      pictureTiles: true,
      opensGroups: true,
      ...(barHeight === BAR.upright ? { basics } : {}),
    };

  const villainMat = Math.round((tableHeight - teamRoom - between) * 0.56);
  const heroMat = tableHeight - between - villainMat;
  const left = area.x + edge + pad;
  const right = area.x + area.width - edge - pad;
  const width = right - left;

  // The villain's mat: the schemes beside him, and under them the minions with the encounter piles at their end.
  const inner = villainMat - pad * 2 - gap;
  const upper = Math.round(inner * 0.56);
  const villainWidth = Math.round(Math.min(width * 0.31, upper * CARD_ASPECT));
  const villain: Rect = { x: right - villainWidth, y: top + pad, width: villainWidth, height: upper };
  const threat: Rect = { x: left, y: top + pad, width: villain.x - gap - left, height: upper };
  const lowerY = top + pad + upper + gap;
  const lower = inner - upper;
  const pilesWidth = clamp(Math.round(width * 0.125), 44, 64);
  const encounter: Rect = { x: right - pilesWidth, y: lowerY, width: pilesWidth, height: lower };
  const enemies: Rect = { x: left, y: lowerY, width: encounter.x - gap - left, height: lower };

  // The player's: the hero with the allies beside, and under them the rest in play with the player's piles.
  const heroTop = top + villainMat + between + pad;
  const heroInner = heroMat - pad * 2 - teamRoom;
  const me: Rect = {
    x: left,
    y: heroTop,
    width: Math.round(width * 0.33),
    height: Math.round((heroInner - gap) * 0.56),
  };
  const handle = options.reviewHandle ?? 0;
  const restY = me.y + me.height + gap;
  const restHeight = heroTop + heroInner - restY;
  // Squeezed by a villain phase the two stand side by side, each wide enough for its name and count.
  const myWidth = (options.villainFoot ?? 0) > 0 && restHeight < PILES_STACK ? pilesWidth * 2 + gap : pilesWidth;
  const myPiles: Rect = { x: right - handle - myWidth, y: restY, width: myWidth, height: restHeight };
  const playArea: Rect = { x: left, y: heroTop, width: right - handle - left, height: heroInner };
  const team: Rect | null =
    teamHeight > 0 ? { x: left, y: heroTop + heroInner + gap, width: right - handle - left, height: teamHeight } : null;

  return {
    zones: { chrome, tabs: null, threat, villain, enemies, encounter, me, playArea, myPiles, team, hand, actionBar },
    tableWindow,
    contentHeight: tableHeight + between,
    looseCards: true,
    pictureTiles: true,
    ...((options.villainFoot ?? 0) > 0 ? {} : { opensGroups: true }),
    ...(barHeight === BAR.upright ? { basics } : {}),
  };
}

/**
 * An upright table's four rows. With a group opened out they are lower, and the opened cards lie in a row of their own
 * under the one they came from, or in its place where nothing else but the piles lay in it.
 */
export function uprightRows(
  metrics: UprightMetrics,
  open: OpenGroup | null,
  openRow: number,
  {
    top,
    height,
    area,
    teamHeight,
    handle,
    fixed,
  }: {
    readonly top: number;
    readonly height: number;
    readonly area: Rect;
    readonly teamHeight: number;
    readonly handle: number;
    readonly fixed: Pick<PlacedZones["zones"], "chrome" | "tabs" | "hand" | "actionBar">;
  },
): Pick<PlacedZones, "zones" | "opened"> {
  const { edge, between, pad, gap, pilesWidth } = metrics;
  const left = area.x + edge + pad;
  const right = area.x + area.width - edge - pad;
  const width = right - left;
  const own = right - handle - left;
  const from = open ? ({ schemes: 0, enemies: 1, ally: 2 }[open.group as string] ?? 3) : -1;
  const weights = metrics.rows.map((weight, row) => (row !== from ? weight : open!.alone ? 0 : weight * 0.8));
  const gaps = open && !open.alone ? 3 : 2;
  const spent = between + pad * 4 + gap * gaps + openRow + (teamHeight > 0 ? teamHeight + gap : 0);
  const share = (height - spent) / weights.reduce((sum, weight) => sum + weight, 0);
  const rows: Rect[] = [];
  let opened: Rect = { x: left, y: 0, width: 0, height: openRow };
  let y = top + pad;
  weights.forEach((weight, row) => {
    const mine = row > 1;
    if (row === 2) y += pad + between + pad - gap;
    const at: Rect = { x: left, y, width: mine ? own : width, height: Math.round(share * weight) };
    if (weight > 0) y += at.height + gap;
    if (row === from) {
      opened = { ...at, y, height: openRow };
      y += openRow + gap;
    }
    rows.push(weight > 0 ? at : opened);
  });
  const [upper, lower, hero, rest] = rows as [Rect, Rect, Rect, Rect];
  const villainWidth = Math.round(
    Math.min(width * metrics.villainShare, Math.max(metrics.villainLeast, upper.height * CARD_ASPECT)),
  );
  const villain: Rect = { ...upper, x: right - villainWidth, width: villainWidth };
  const encounter: Rect = { ...lower, x: right - pilesWidth, width: pilesWidth };
  const enemies: Rect = { ...lower, width: encounter.x - gap - left };
  const myPiles: Rect = { ...rest, x: rest.x + rest.width - pilesWidth, width: pilesWidth };
  if (open?.alone) opened = { ...opened, width: opened.width - pilesWidth - gap };
  return {
    zones: {
      ...fixed,
      threat: { ...upper, width: villain.x - gap - left },
      villain,
      enemies,
      encounter,
      // With the allies out of it, the hero has the row to itself.
      me: { ...hero, width: open?.group === "ally" ? hero.width : Math.round(width * metrics.heroShare) },
      playArea: { ...hero, height: rest.y + rest.height - hero.y },
      myPiles,
      team: teamHeight > 0 ? { x: left, y, width: own, height: teamHeight } : null,
    },
    ...(open ? { opened: { group: open.group, rect: opened } } : {}),
  };
}

function sideways({ formFactor, area, viewport, options }: PlaceInput): PlacedZones {
  const { edge, between, pad, gap } = PHONE;
  const scale = scaleOf(options);
  const squeezed = scale > 1 || (options.villainFoot ?? 0) > 0 || isReplay(options);
  const short = isShortTable(viewport);
  const chromeHeight = short ? CHROME_HEIGHT[formFactor] : SIDEWAYS_CHROME;
  const chrome: Rect = { ...viewport, height: chromeHeight + (options.chromeExtra ?? 0) };
  const bottom = area.y + area.height;
  // The buttons stand either side of the hand, over the foot of the screen.
  // On a short table the villain phase's dock takes their row, as it does upright: its own buttons are the ones to press.
  const docked = short && (options.villainFoot ?? 0) > 0;
  const strip = isReplay(options) || docked ? 0 : short ? BAR.short : BAR.sideways;
  const handHeight = Math.max(strip, scaledHand(docked ? DOCKED_HAND : phoneHand(viewport), scale, area.height, 0.34));
  // Narrower than a thumb wants only where a lesson's guide and the log leave a short table that little.
  const commitWidth = Math.round(Math.min(area.width * 0.3, clamp(area.width * 0.25, 160, 230)));
  const basicsWidth = Math.round(Math.min(area.width * 0.32, clamp(area.width * 0.27, 170, 250)));
  const actionBar: Rect = {
    x: area.x + area.width - commitWidth,
    y: bottom - strip,
    width: commitWidth,
    height: strip,
  };
  const basics: Rect = { x: area.x + edge, y: bottom - strip, width: basicsWidth - edge, height: strip };
  const hand: Rect = {
    x: area.x + basicsWidth,
    y: bottom - handHeight,
    width: area.width - basicsWidth - commitWidth,
    height: handHeight,
  };

  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const tableHeight = Math.max(tableWindow.height - between, squeezed ? SQUEEZED_FLOOR.sideways : TABLE_FLOOR.sideways);
  const inner = tableHeight - pad * 2;
  const y = top + pad;

  const matWidth = Math.round((area.width - edge * 2 - between) / 2);
  const left = area.x + edge + pad;
  const villainRight = area.x + edge + matWidth - pad;
  const width = villainRight - left;
  const upper = Math.round((inner - gap) * 0.54);
  const lowerY = y + upper + gap;
  const lower = inner - upper - gap;
  const villainWidth = Math.round(Math.min(width * 0.3, Math.max(84, upper * CARD_ASPECT)));
  const villain: Rect = { x: villainRight - villainWidth, y, width: villainWidth, height: upper };
  const threat: Rect = { x: left, y, width: villain.x - gap - left, height: upper };
  const pilesWidth = clamp(Math.round(width * 0.125), 40, 60);
  const encounter: Rect = { x: villainRight - pilesWidth, y: lowerY, width: pilesWidth, height: lower };
  const enemies: Rect = { x: left, y: lowerY, width: encounter.x - gap - left, height: lower };

  const heroLeft = villainRight + pad + between + pad;
  const heroRight = area.x + area.width - edge - pad - (options.reviewHandle ?? 0);
  const teamWidth = options.playerCount > 2 ? TEAM_COLUMN.more : TEAM_COLUMN.one;
  const cardsRight = options.playerCount > 1 ? heroRight - teamWidth - gap : heroRight;
  const heroUpper = Math.round((inner - gap) * 0.54);
  const me: Rect = { x: heroLeft, y, width: Math.round((heroRight - heroLeft) * 0.31), height: heroUpper };
  const playArea: Rect = { x: heroLeft, y, width: cardsRight - heroLeft, height: inner };
  const restY = y + heroUpper + gap;
  const myPiles: Rect = { x: cardsRight - pilesWidth, y: restY, width: pilesWidth, height: y + inner - restY };
  const team: Rect | null =
    options.playerCount > 1 ? { x: heroRight - teamWidth, y: y - 2, width: teamWidth, height: inner + 4 } : null;

  return {
    zones: { chrome, tabs: null, threat, villain, enemies, encounter, me, playArea, myPiles, team, hand, actionBar },
    tableWindow,
    contentHeight: tableHeight + between,
    looseCards: true,
    pictureTiles: true,
    ...(strip > 0 ? { basics } : {}),
  };
}
