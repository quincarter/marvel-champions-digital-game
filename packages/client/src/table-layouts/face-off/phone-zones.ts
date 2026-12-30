/**
 * Face-off on a small screen, from the drawings (`Faceoff-pixel`, `Faceoff-se`, `Faceoff-se-side`): both faces, every
 * zone at once and no tabs. A tall screen has the two faces over the schemes, then your cards down the left and the
 * villain's down the right; a wide, low one has a face either side of the field, as a desktop does. A short table
 * (`isShortTable`) lies as a phone held sideways does, with more room; so does any wide one at the Tablet density.
 */

import { ROW_SAYS_STATS } from "../../view/basic-powers-layout.js";
import { CHROME_HEIGHT, isShortHeight, scaledHand, scaleOf, type Rect, type TableSides } from "../../view/layout.js";
import { faceCard, footPeek } from "./face-off-card.js";
import { mirrorBlocks } from "../mirror-blocks.js";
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

const EDGE = 6;
const GAP = 6;

/** The piles' column at its narrowest and widest, and the width of two side by side. */
const PILES = { min: 44, max: 60, beside: 92, shared: 60 } as const;
/** A low table's piles lie side by side in a row under this, where one over the other each would be under 40 high. */
const PILES_STACK = 84;
/** What the cards beside them keep of the row then: with less, those would be the ones too small. */
const BESIDE_PILES = 230;
/**
 * Upright: what holds the faces, the schemes and two rows of enemies over the piles. With less, the hand gives up height
 * first, down to its cards' names, and then the table scrolls, its piles going out of sight before anything over them.
 */
const TABLE_FLOOR = 325;
/** The piles' row at its lowest, with the gap over it. */
const PILES_ROW = 40 + GAP;

/** Sideways: what the schemes and two rows of cards take before the hand gives up height. */
const ROWS_KEEP = GAP * 4 + 40 + 88;
/** The least height of a row of cards. With less for each of the two, both players' cards share one. */
const CARD_ROW = 42;
/** A row of enemies this high reads well; a taller table gives your side the larger share. */
const ENEMY_ROW = 160;
/** What the schemes and two such rows take, with the hand at its least: a phase that opens never moves the cards. */
const TWO_ROWS_KEEP = GAP * 4 + 40 + CARD_ROW * 2;
/** What the schemes and one shared row take. */
const SHARED_KEEP = GAP * 3 + 40 + CARD_ROW;
/** The hand at its least, down to its cards' names, and where it stops while both share a row. */
const HAND_LEAST = 38;
const HAND_KEEP = 52;
/** With less for those three than this, a team has no row to itself. */
const ROWS_BESIDE = 146;

/** The hand over a low table's docked villain phase. */
const DOCKED_HAND = 72;
/** Your row's there, and the least of the enemies': your allies need it for what each would take, under their numbers. */
const DOCKED_ROWS = { own: 118, share: 0.56, enemies: 76 } as const;
const dockedEnemies = (both: number): number =>
  Math.min(both * (1 - DOCKED_ROWS.share), Math.max(DOCKED_ROWS.enemies, both - DOCKED_ROWS.own));
/** A short table's hand narrower than this, beside an open log, has the row over the buttons instead of theirs. */
const HAND_BESIDE = 220;
/** With this much left for the hand, a short table's powers have the width to say all the hero's stats. */
const HAND_KEPT = 320;

/** Faces lower than this say their stats as the small tiles do. */
const CHIPS_UNDER = 200;

/** A scheme tile this high says a long name in two lines (`pictureTilePlan`). */
const SCHEMES_NAMED = 84;
/** It takes that height only where this much stays for both sides' cards: three rows of enemies over the piles. */
const CARDS_WITH_NAMES = 230;

const clamp = (low: number, value: number, high: number): number => Math.round(Math.min(high, Math.max(low, value)));

/** The two faces keep their places around the opened row. */
const FACES = ["me", "villain"] as const;

/** A replay's controls want the width of the screen, in one row where it is held sideways and has no height for two. */
export const smallZones = overReplay(
  (input) => withSmallGroups(liesSideways(input) ? sideways(input) : upright(input), input, FACES),
  ({ viewport }) => isSideways(viewport),
);

function upright(input: PlaceInput): UngroupedZones {
  const { area, viewport, options } = input;
  const foot = options.villainFoot ?? 0;
  const wideBar = shortBar(input);
  const chrome: Rect = wideBar ?? { ...viewport, height: uprightBarHeight(options) };
  const bottom = area.y + area.height;
  // A replay has its own transport, and the villain phase its own buttons: neither needs this row.
  const barHeight = isReplay(options) ? 0 : Math.max(0, BAR.upright - foot);
  const basicsWidth = Math.round(area.width * 0.5);
  const actionBar: Rect = {
    x: area.x + basicsWidth,
    y: bottom - barHeight,
    width: area.width - basicsWidth,
    height: barHeight,
  };
  const basics: Rect = { x: area.x + EDGE, y: actionBar.y, width: basicsWidth - EDGE, height: barHeight };
  const usualHand = phoneHand(viewport);
  const top = chrome.y + chrome.height + (options.replayBar ?? 0);
  const teamRoom = options.playerCount > 1 ? TEAM_ROW + GAP * 2 : 0;
  const spare = actionBar.y - top - TABLE_FLOOR - teamRoom;
  const handHeight = Math.max(HAND_KEEP, Math.min(scaledHand(usualHand, scaleOf(options), area.height, 0.3), spare));
  const hand: Rect = { x: area.x, y: actionBar.y - handHeight, width: area.width, height: handHeight };

  const tableWindow: Rect = { x: area.x, y: top, width: area.width, height: hand.y - top };
  // Bigger cards make the hand taller, as at Face-off's other sizes, while the table keeps its floor.
  // No more than the piles goes under the hand: enemies stay in sight above them.
  const tableHeight = Math.max(tableWindow.height, Math.min(TABLE_FLOOR + teamRoom, tableWindow.height + PILES_ROW));
  const own = tableHeight - teamRoom;

  const left = area.x + EDGE;
  const usable = area.width - EDGE * 2;
  const team: Rect | null = teamRoom > 0 ? { x: left, y: top + GAP, width: usable, height: TEAM_ROW } : null;

  const facesTop = top + teamRoom;
  const faces = clamp(124, own * 0.27, 210);
  const middle = area.x + Math.round(area.width / 2);
  const lean = Math.round(area.width * 0.055);
  const infoHeight = clamp(80, faces * 0.7, 130);
  const infoY = facesTop + faces - infoHeight - 4;
  const infoWidth = Math.round(area.width / 2 - lean / 2) - EDGE * 2;
  const heroRect: Rect = { x: area.x, y: facesTop, width: middle - area.x + lean / 2 - 1, height: faces };
  const villainX = middle - lean / 2 + 1;
  const villainRect: Rect = { x: villainX, y: facesTop, width: area.x + area.width - villainX, height: faces };
  // Over the other heroes' row, or a replay's controls at the top, there is nothing for a picture to show through.
  const behindBar = wideBar || teamRoom > 0 || options.replayBar ? 0 : chrome.height;
  const peek = footPeek(input.stored, own);
  const card = faceCard(input.stored, own);
  const sides: TableSides = {
    hero: {
      rect: heroRect,
      info: { x: left, y: infoY, width: infoWidth, height: infoHeight },
      lean: { edge: "right", by: lean },
      chipsUnder: CHIPS_UNDER,
      behindBar,
      ...card,
    },
    villain: {
      rect: villainRect,
      info: { x: area.x + area.width - EDGE - infoWidth, y: infoY, width: infoWidth, height: infoHeight },
      lean: { edge: "left", by: lean },
      chipsUnder: CHIPS_UNDER,
      behindBar,
      ...card,
    },
  };

  const schemesTop = facesTop + faces + GAP + peek;
  // High enough for a name in two lines where the rows of cards below keep their room.
  const belowSchemes = tableHeight - teamRoom - faces - peek - GAP * 3;
  const schemes =
    belowSchemes - SCHEMES_NAMED >= CARDS_WITH_NAMES ? SCHEMES_NAMED : clamp(50, own * 0.12, SCHEMES_NAMED);
  const cardsTop = schemesTop + schemes + GAP;
  const cards = top + tableHeight - GAP - cardsTop;
  const piles = clamp(40, cards * 0.18, 62);
  const column = Math.round((usable - GAP * 2) / 2);
  const pilesTop = cardsTop + cards - piles;
  const villainLeft = left + usable - column;
  // What the review handle on the right edge sits beside stops short of it (#227, #1375).
  const villainColumn = column - (options.reviewHandle ?? 0);

  return {
    zones: {
      chrome,
      tabs: null,
      team,
      me: heroRect,
      villain: villainRect,
      threat: { x: left, y: schemesTop, width: usable, height: schemes },
      // The piles stand in its foot, under the groups of its cards.
      playArea: { x: left, y: cardsTop, width: column, height: cards },
      myPiles: { x: left, y: pilesTop, width: Math.round(column * 0.52), height: piles },
      enemies: { x: villainLeft, y: cardsTop, width: villainColumn, height: cards - piles - GAP },
      encounter: { x: villainLeft, y: pilesTop, width: villainColumn, height: piles },
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: tableHeight,
    schemesAcross: true,
    sides,
    talk: {
      x: area.x + EDGE,
      y: facesTop + 2,
      width: area.width - EDGE * 2,
      height: infoY + INFO_LEAD - facesTop - 4,
    },
    playSheet: { x: area.x, y: cardsTop - GAP, width: area.width, height: bottom - cardsTop + GAP },
    ...(barHeight === BAR.upright ? { basics } : {}),
  };
}

/** How far under the top of a side's numbers its first line of them starts. */
const INFO_LEAD = 10;

/** The two sides run to the foot of the screen, so this table never scrolls: its rows do, each on its own. */
function sideways(input: PlaceInput): UngroupedZones {
  const { area, viewport, options } = input;
  const wideBar = shortBar(input);
  const row = wideBar ? BAR.short : BAR.sideways;
  const chrome: Rect = wideBar ?? {
    ...viewport,
    height: CHROME_HEIGHT.phoneLandscape + (options.chromeExtra ?? 0),
  };
  const top = chrome.y + chrome.height + (options.replayBar ?? 0);
  const bottom = area.y + area.height;
  const right = area.x + area.width;
  const strip = isReplay(options) ? 0 : Math.max(0, row - (options.villainFoot ?? 0));

  // On a page with the height for it, the faces and the schemes grow past what a low one gives them.
  const sideWidth = clamp(124, area.width * 0.2, Math.max(200, viewport.height * 0.3));
  const lean = Math.round(sideWidth / 7);
  const fieldLeft = area.x + sideWidth + 4;
  const field = right - sideWidth - 4 - fieldLeft;

  // Never narrower than the villain's side, whose numbers the hand would run over.
  const barWidth = strip > 0 ? Math.max(sideWidth, clamp(168, sideWidth + field * 0.1, 236)) : sideWidth;
  const actionBar: Rect = { x: right - barWidth, y: bottom - strip, width: barWidth, height: strip };
  // Four of them want more than a small phone's side: the hand starts after.
  const saying = Math.max(sideWidth, ROW_SAYS_STATS + EDGE);
  const says = isShortHeight(viewport) && area.width - barWidth - saying - 8 >= HAND_KEPT;
  const basicsEnd = area.x + (says ? saying : Math.max(sideWidth, 200));
  const basics: Rect = { x: area.x + EDGE, y: bottom - strip, width: basicsEnd - area.x - EDGE, height: strip };
  const besideWidth = right - barWidth - 4 - (basicsEnd + 4);
  const over = wideBar !== null && strip > 0 && besideWidth < HAND_BESIDE;
  const handLeft = strip > 0 && !over ? basicsEnd + 4 : fieldLeft;
  const handFoot = over ? bottom - strip : bottom;
  // It gives way to a low table's docked villain phase, so that both rows of cards stay tall.
  const docked = isShortHeight(viewport) && strip < row && !isReplay(options);
  const usualHand = docked ? DOCKED_HAND : phoneHand(viewport);
  // It gives way, down to its cards' names, to the rows an open villain phase or a turn banner squeezes.
  const spare = handFoot - top - ROWS_KEEP;
  const twoRows = handFoot - top - TWO_ROWS_KEEP >= HAND_LEAST;
  // Never lower than the buttons beside it, which would lie over the row above.
  const handLeast = Math.max(
    over ? 0 : strip,
    twoRows ? HAND_LEAST : clamp(HAND_LEAST, bottom - top - SHARED_KEEP, HAND_KEEP),
  );
  const handHeight = Math.max(handLeast, Math.min(scaledHand(usualHand, scaleOf(options), area.height, 0.28), spare));
  const hand: Rect = {
    x: handLeft,
    y: handFoot - handHeight,
    width: over ? field : right - barWidth - 4 - handLeft,
    height: handHeight,
  };
  const tableWindow: Rect = { x: area.x, y: top, width: area.width, height: hand.y - top };

  const team = options.playerCount > 1;
  const room = hand.y - top - GAP * 4;
  // The other heroes have a row of their own while the rest keep theirs; else they stand beside the schemes.
  const beside = team && room - TEAM_ROW - GAP < ROWS_BESIDE;
  const teamRoom = team && !beside ? TEAM_ROW + GAP : 0;
  const rowsTop = top + GAP + teamRoom;
  const rows = room - teamRoom;
  const schemes = beside
    ? clamp(40, rows - 88, TEAM_ROW)
    : clamp(40, rows * (docked ? 0.2 : 0.23), Math.max(80, rows * 0.19));
  const schemesWidth = beside ? Math.round(field * 0.52) : field;
  // A turn banner over an open villain phase: the villain's cards on his side of one row, yours on yours.
  const shared = rows - schemes < CARD_ROW * 2;
  // Your cards lie in up to three rows and the enemies in one, so past what that one needs, yours have more.
  const half = (rows - schemes) / 2;
  const enemyRow = shared
    ? rows - schemes + GAP
    : Math.round(docked ? dockedEnemies(half * 2) : Math.min(half, Math.max(ENEMY_ROW, half * 0.8)));
  const playerRow = shared ? enemyRow : rows - schemes - enemyRow;
  const enemyTop = rowsTop + schemes + GAP;
  const playerTop = shared ? enemyTop : enemyTop + enemyRow + GAP;
  const own = shared ? Math.round(field * 0.55) : field;
  const enemyLeft = shared ? fieldLeft + own + GAP : fieldLeft;
  const enemyWidth = right - sideWidth - 4 - enemyLeft;
  // Too low for two on top of each other, they stand side by side.
  const pilesIn = (low: boolean): number => {
    if (shared) return PILES.shared;
    const abreast = enemyRow < 58 || (low && field - PILES.beside - GAP >= BESIDE_PILES);
    return abreast ? PILES.beside : clamp(PILES.min, field * 0.11, PILES.max);
  };
  // His do as soon as a low table's villain phase is docked, so that they keep still as it opens further.
  const pileWidth = pilesIn(docked);
  const myWidth = pilesIn(isShortHeight(viewport) && playerRow < PILES_STACK);

  const infoFoot = bottom - strip - 6;
  const infoHeight = clamp(84, (infoFoot - top) * 0.5, 150);
  const heroRect: Rect = { x: area.x, y: top, width: sideWidth, height: bottom - top };
  const villainRect: Rect = { ...heroRect, x: right - sideWidth };
  const info: Rect = {
    x: area.x + EDGE,
    y: infoFoot - infoHeight,
    width: sideWidth - lean - EDGE * 2,
    height: infoHeight,
  };
  // Only a phone's title bar lets a picture show behind it.
  const behindBar = wideBar || isReplay(options) ? 0 : chrome.height;
  const sides: TableSides = {
    hero: { rect: heroRect, info, lean: { edge: "right", by: lean }, chipsUnder: CHIPS_UNDER, behindBar },
    villain: {
      rect: villainRect,
      info: { ...info, x: right - EDGE - info.width },
      lean: { edge: "left", by: lean },
      chipsUnder: CHIPS_UNDER,
      behindBar,
    },
  };

  const theirs = {
    encounter: { x: enemyLeft, y: enemyTop, width: pileWidth, height: enemyRow },
    enemies: { x: enemyLeft + pileWidth + GAP, y: enemyTop, width: enemyWidth - pileWidth - GAP, height: enemyRow },
  };
  // On any table but a phone's, his cards begin at his own side, as on a desktop.
  const { encounter, enemies } = wideBar ? mirrorBlocks(theirs, ["encounter", "enemies"]) : theirs;

  return {
    zones: {
      chrome,
      tabs: null,
      team: beside
        ? {
            x: fieldLeft + schemesWidth + GAP,
            y: rowsTop,
            width: field - schemesWidth - GAP,
            height: schemes,
          }
        : team
          ? { x: fieldLeft, y: top + GAP, width: field, height: TEAM_ROW }
          : null,
      me: heroRect,
      villain: villainRect,
      threat: { x: fieldLeft, y: rowsTop, width: schemesWidth, height: schemes },
      encounter,
      enemies,
      playArea: { x: fieldLeft, y: playerTop, width: own, height: playerRow },
      // On a phone across the field from the encounter piles, so the two are never taken for each other.
      myPiles: { x: fieldLeft + own - myWidth, y: playerTop, width: myWidth, height: playerRow },
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: tableWindow.height,
    schemesAcross: true,
    sides,
    warnings: { x: fieldLeft, y: top + GAP, width: field, height: hand.y - top - GAP * 2 },
    // Between the two faces, over everything but the schemes and the team.
    playSheet: { x: handLeft, y: enemyTop - GAP, width: hand.width, height: bottom - enemyTop + GAP },
    ...(strip === row ? { basics } : {}),
  };
}
