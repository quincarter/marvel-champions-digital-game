/**
 * The two mats on a phone, from the drawings (`Playmat-pixel`, `Playmat-se`, `Playmat-se-side`): every zone on screen at
 * once and no tabs. Held upright the villain's mat lies over the player's, with the hand and one row of buttons under
 * them; held sideways the mats stand side by side, the villain's on the left. A short table (`isShortTable`) lies as a
 * phone held sideways does, with more room.
 */

import {
  CARD_ASPECT,
  CHROME_HEIGHT,
  isShortHeight,
  isShortTable,
  scaledHand,
  scaleOf,
  type LayoutOptions,
  type Rect,
} from "../../view/layout.js";
import { heroPlaceWidth, pilesAbreast } from "../../view/low-table.js";
import { villainExtras } from "../../view/villain-extras.js";
import { overReplay } from "../over-replay.js";
import {
  isReplay,
  isSideways,
  liesSideways,
  PHONE_BAR as BAR,
  PHONE_TEAM_ROW as TEAM_ROW,
  phoneHand,
  shortBar,
  uprightBarHeight,
} from "../phone-shape.js";
import { withSmallGroups } from "../small-groups.js";
import type { PlaceInput, UngroupedZones } from "../table-layout.js";

/** Between a mat and the edge of the screen, between the mats, from a mat's edge to its cards, and between those. */
export const PHONE = { edge: 6, between: 6, pad: 6, gap: 6 } as const;

/** Held sideways the teammates stand in a column at the end of the hero's mat: a row would leave its cards no height. */
const TEAM_COLUMN = { one: 62, more: 100 } as const;
/** The title bar on one row, on a phone too small to be told from an upright one by its width (667 by 375) as well. */
const SIDEWAYS_CHROME = CHROME_HEIGHT.phoneLandscape;
/** The hand over a short table's docked villain phase. */
const DOCKED_HAND = 84;
/** Its share of a page with more height than that. */
const DOCKED_HAND_SHARE = 0.15;
/** Under this the two mats no longer fit their rows, and the table scrolls. */
const TABLE_FLOOR = { upright: 400, sideways: 216 } as const;
/**
 * While the villain phase or a replay's controls stand under the table, they may squeeze the mats this far first. So may
 * the hand, which is what the Card size setting grows on a phone: a table that scrolled for it would put the hero's or
 * the minions' health out of sight.
 */
const SQUEEZED_FLOOR = { upright: 290, sideways: 158 } as const;
/** The least of the hand under a villain phase, down to its cards' names, where the table over it needs the room. */
const HAND_LEAST = 30;

/** `usual`, or as much less as a villain phase along the foot needs for the table to stay whole over the hand. */
const handOver = (usual: number, bottom: number, tableTop: number, floor: number, options: LayoutOptions): number =>
  (options.villainFoot ?? 0) > 0
    ? Math.min(usual, Math.max(HAND_LEAST, bottom - tableTop - floor - PHONE.between))
    : usual;

/** Upright: under this the player's two piles cannot stand one over the other and still be read. */
const PILES_STACK = 60;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** One mat over the other wants the height: a lower page keeps them side by side, however little docks leave it. */
const STACKED_FROM = 640;
const beside = (input: PlaceInput): boolean =>
  liesSideways(input) || (isSideways(input.viewport) && input.viewport.height < STACKED_FROM);

export const phoneZones = overReplay(
  (input) => withSmallGroups(beside(input) ? sideways(input) : upright(input), input),
  ({ viewport }) => isSideways(viewport),
);

function upright(input: PlaceInput): UngroupedZones {
  const { area, viewport, options } = input;
  const { edge, between, pad, gap } = PHONE;
  const scale = scaleOf(options);
  const squeezed = scale > 1 || (options.villainFoot ?? 0) > 0 || isReplay(options);
  const chrome: Rect = shortBar(input) ?? { ...viewport, height: uprightBarHeight(options) };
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
  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const teamHeight = options.playerCount > 1 ? TEAM_ROW : 0;
  const teamRoom = teamHeight > 0 ? teamHeight + gap : 0;
  const floor = (squeezed ? SQUEEZED_FLOOR.upright : TABLE_FLOOR.upright) + teamRoom;
  const usualHand = scaledHand(phoneHand(viewport), scale, area.height, 0.3);
  const handHeight = handOver(usualHand, actionBar.y, windowTop, floor, options);
  const hand: Rect = { x: area.x, y: actionBar.y - handHeight, width: area.width, height: handHeight };

  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const tableHeight = Math.max(tableWindow.height - between, floor);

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
    ...(barHeight === BAR.upright ? { basics } : {}),
  };
}

function sideways({ formFactor, area, viewport, options }: PlaceInput): UngroupedZones {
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
  const usualStrip = isReplay(options) || docked ? 0 : short ? BAR.short : BAR.sideways;
  const usualHand = scaledHand(
    docked ? Math.max(DOCKED_HAND, viewport.height * DOCKED_HAND_SHARE) : phoneHand(viewport),
    scale,
    area.height,
    0.34,
  );
  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const floor = squeezed ? SQUEEZED_FLOOR.sideways : TABLE_FLOOR.sideways;
  const handHeight = handOver(Math.max(usualStrip, usualHand), bottom, windowTop, floor, options);
  const strip = Math.min(usualStrip, handHeight);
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

  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const tableHeight = Math.max(tableWindow.height - between, floor);
  const inner = tableHeight - pad * 2;
  const y = top + pad;

  const matWidth = Math.round((area.width - edge * 2 - between) / 2);
  const left = area.x + edge + pad;
  const villainRight = area.x + edge + matWidth - pad;
  const width = villainRight - left;
  const upper = Math.round((inner - gap) * 0.54);
  const lowerY = y + upper + gap;
  const lower = inner - upper - gap;
  // A low table draws the hero and the villain as whole cards, in places of that shape.
  const low = isShortHeight(viewport);
  const villainWidth = Math.round(Math.min(width * (low ? 0.36 : 0.3), Math.max(84, upper * CARD_ASPECT)));
  const villain: Rect = { x: villainRight - villainWidth, y, width: villainWidth, height: upper };
  const threat: Rect = { x: left, y, width: villain.x - gap - left, height: upper };
  const narrowPiles = clamp(Math.round(width * 0.125), 40, 60);
  const pilesIn = (mat: number): number => (low ? pilesAbreast(mat) : null) ?? narrowPiles;
  const row = options.villainRow;
  const enemiesScroll = (piles: number): boolean => {
    const room: Rect = { x: left, y: lowerY, width: width - piles - gap, height: lower };
    const table = { apart: false, phone: false, lowTable: low };
    return villainExtras(room, row?.minions ?? 0, row?.attached ?? 0, row?.environments ?? 0, table).tiles.rows.scrolls;
  };
  // Every minion in sight comes before a deck as large as they are.
  const pilesWidth = enemiesScroll(pilesIn(width)) ? narrowPiles : pilesIn(width);
  const encounter: Rect = { x: villainRight - pilesWidth, y: lowerY, width: pilesWidth, height: lower };
  const enemies: Rect = { x: left, y: lowerY, width: encounter.x - gap - left, height: lower };

  const heroLeft = villainRight + pad + between + pad;
  const heroRight = area.x + area.width - edge - pad - (options.reviewHandle ?? 0);
  const teamWidth = options.playerCount > 2 ? TEAM_COLUMN.more : TEAM_COLUMN.one;
  const cardsRight = options.playerCount > 1 ? heroRight - teamWidth - gap : heroRight;
  const heroUpper = Math.round((inner - gap) * 0.54);
  const heroWidth = Math.round((heroRight - heroLeft) * 0.31);
  const meWidth = low ? heroPlaceWidth(cardsRight - heroLeft, heroUpper, heroWidth) : heroWidth;
  const me: Rect = { x: heroLeft, y, width: meWidth, height: heroUpper };
  const playArea: Rect = { x: heroLeft, y, width: cardsRight - heroLeft, height: inner };
  const restY = y + heroUpper + gap;
  const myWidth = pilesIn(cardsRight - heroLeft);
  const myPiles: Rect = { x: cardsRight - myWidth, y: restY, width: myWidth, height: y + inner - restY };
  const team: Rect | null =
    options.playerCount > 1 ? { x: heroRight - teamWidth, y: y - 2, width: teamWidth, height: inner + 4 } : null;

  return {
    zones: { chrome, tabs: null, threat, villain, enemies, encounter, me, playArea, myPiles, team, hand, actionBar },
    tableWindow,
    contentHeight: tableHeight + between,
    ...(strip > 0 ? { basics } : {}),
  };
}
