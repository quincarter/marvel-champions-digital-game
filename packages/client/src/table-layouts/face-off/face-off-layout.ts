/**
 * Face-off: your hero fills one side of the table and the villain the other, with the field between them.
 *
 *  - Desktop and a tablet held sideways: the two sides run the full height, left and right. Between them, from the top:
 *    the schemes in a row, the villain's cards, yours, and the hand. The villain's cards lie against his side, his piles
 *    outermost. The action bar is the foot of that side.
 *  - A tablet held upright, or a table squeezed as narrow by what is docked beside it: the two sides share the top, then
 *    the schemes, then your cards on the left and the villain's on the right, the hand and the action bar.
 *  - Phones, and a short table: `phone-zones.ts`.
 */

import {
  actionBarHeight,
  CARD_ASPECT,
  CHROME_HEIGHT,
  GUTTER,
  isShortTable,
  scaledHand,
  scaleOf,
  type Rect,
  type TableSides,
} from "../../view/layout.js";
import { commitBarLayout } from "../../view/basic-powers-layout.js";
import { LOOSE_PLAY_END, LOOSE_PLAY_FLOOR, LOOSE_PLAY_KEEP } from "../../view/loose-play-area.js";
import { VILLAIN_SHORT_TABLE_DOCK } from "../../view/loose-villain-panel-layout.js";
import { FOLD_HEIGHT, STRIP_SPACE } from "../../view/scenario-strip.js";
import { replayStrip } from "../../view/replay-transport-model.js";
import type { PlacedZones, PlaceInput, TableLayout } from "../table-layout.js";
import { edgeRoom, faceCard, footPeek, sideCard } from "./face-off-card.js";
import { enterFaceOff, peekFaceOff } from "./face-off-entrance.js";
import { drawFaceOffField } from "./face-off-field.js";
import { villainRowOf, villainRows } from "./face-off-groups.js";
import { roomToOpen, villainPlaceOf } from "../../view/stack-state.js";
import { groupsThatStay, type VillainPlace } from "../../view/villain-row.js";
import { isWideTable } from "../../view/wide-table.js";
import { setFaceOffField } from "./face-off-setting.js";
import { mirrorBlocks } from "../mirror-blocks.js";
import { smallZones } from "./phone-zones.js";
import { withSmallGroups } from "../small-groups.js";

const clamp = (low: number, value: number, high: number): number => Math.round(Math.min(high, Math.max(low, value)));

/** With less room than this left by what is docked beside the table, the field between two sides is too narrow. */
const FACING_MIN_WIDTH = 520;
/** Under this width the sides stand slim, so the villain phase beside a small tablet's table leaves its shape alone. */
const SLIM_UNDER = 700;

/** How far the opened side schemes keep from the two sides. */
const OPEN_CLEAR = 10;

/** The hand's height over a villain phase along the foot of a landscape table. */
const DOCKED_HAND = 84;

/** The prompt box's height before a mode asks for more. */
const PROMPT_HEIGHT = 138;

/** The lowest the row of schemes goes: two lines over a tile's name, under either Threat bar. */
const SCHEMES_MIN_HEIGHT = 96;
/** What a neutral play area's row of chips takes at the foot of the schemes (`placeStrip`), so the tiles keep theirs. */
const CHIP_ROW = FOLD_HEIGHT + STRIP_SPACE;
/** What the two rows of cards keep on a screen too crowded for that, where the schemes give way again. */
const ROWS_UNDER_SCHEMES = 100;
/** Two rows of your cards at their least height, with the gap between them and the area's own edges. */
const TWO_ROWS = LOOSE_PLAY_FLOOR * 2 + 10;
/** The villain's row gives up height for that only down to this. */
const ENEMY_ROW_KEEP = 190;
/** The narrowest play area whose two rows leave the Sort button its column. */
const TWO_ROWS_WIDTH = LOOSE_PLAY_KEEP + LOOSE_PLAY_END + 16;
/** The sheet of every card in play is this tall, unless a face would go under it: a row of large cards and more. */
const SHEET_MIN_HEIGHT = 420;

/** A side's share of the width, and its bounds: narrower than this a name and three stats have no room. */
const SIDE_SHARE = 0.225;
const SIDE_MIN = 184;
const SLIM_SIDE_MIN = 120;
const SIDE_MAX = 520;
/** How far a side's inner edge leans, for each pixel of its width. */
const LEAN = 1 / 6;

export const faceOffLayout: TableLayout = {
  place(input) {
    if (isShortTable(input.viewport)) return smallZones(input);
    switch (input.formFactor) {
      case "phone":
      case "phoneLandscape":
        return smallZones(input);
      case "tabletPortrait":
        // The card groups of a phone, with a tablet's room.
        return withSmallGroups(uprightZones(input), input, ["me", "villain"]);
      default:
        return input.area.width < FACING_MIN_WIDTH ? uprightZones(input) : facingZones(input);
    }
  },
  drawGround: drawFaceOffField,
  setTable: setFaceOffField,
  enter: enterFaceOff,
  opensPeek: peekFaceOff,
  narrowest: SLIM_UNDER,
  // Neither side is below the other here, so there is no villain's half to cover.
  villainPhase: (formFactor, short) =>
    !short && (formFactor === "desktop" || formFactor === "tabletLandscape") ? "beside" : "foot",
};

/** The title bar spans the screen, whatever stands beside the table. */
const chromeOf = ({ viewport, formFactor, options }: PlaceInput): Rect => ({
  ...viewport,
  height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0),
});

function facingZones(input: PlaceInput): PlacedZones {
  const { formFactor, options } = input;
  const replay = options.replay ? replayStrip(input.area) : null;
  const area = replay?.above ?? input.area;
  const gutter = GUTTER[formFactor];
  const gap = Math.round(gutter * 0.75);
  const chrome = chromeOf(input);
  const top = chrome.y + chrome.height;
  const bottom = area.y + area.height;
  const right = area.x + area.width;

  const sideMin = area.width < SLIM_UNDER ? SLIM_SIDE_MIN : SIDE_MIN;
  const sideWidth = clamp(sideMin, area.width * SIDE_SHARE, Math.min(SIDE_MAX, area.height * 0.42));
  const lean = Math.round(sideWidth * LEAN);
  // The field, clear of both sides at their widest.
  const fieldLeft = area.x + sideWidth + 4;
  const fieldWidth = right - sideWidth - 4 - fieldLeft;
  const beside = edgeRoom(input.stored, lean);
  const rowLeft = fieldLeft + beside;
  const rowWidth = fieldWidth - beside * 2;

  // How far a villain phase along the foot has slid in: the hand and the bar, which wait then, give the rows their room.
  const docked = Math.min(1, (options.villainFoot ?? 0) / VILLAIN_SHORT_TABLE_DOCK);
  const waiting = (height: number): number => Math.round(height - Math.max(0, height - DOCKED_HAND) * docked);

  // Tall enough for two rows of controls, as on a phone: the bar is about a phone's width here.
  const barHeight = waiting(actionBarHeight("phone") + 12);
  const barWidth = Math.min(sideWidth + Math.round(fieldWidth * 0.12), 420);
  const corner: Rect = { x: right - barWidth, y: bottom - barHeight, width: barWidth, height: barHeight };
  const actionBar = replay?.bar ?? corner;

  // An open mode asks here, over the foot of the bar, so the hand keeps its height. A replay never asks.
  const prompt: Rect = { ...corner, y: bottom - PROMPT_HEIGHT, height: PROMPT_HEIGHT };

  // The same at every card size: larger cards sink off the screen's foot (`handSink`) and leave the rows their height.
  const handHeight = waiting(clamp(132, area.height * 0.215, 340));
  const hand: Rect = {
    x: fieldLeft,
    y: bottom - handHeight,
    // The bar stops growing before a side does, so on a very wide screen the side is what the hand stops at.
    width: replay ? fieldWidth : Math.min(fieldWidth, corner.x - gap - fieldLeft),
    height: handHeight,
  };

  const windowBottom = replay ? hand.y : Math.min(hand.y, corner.y);
  const tableWindow: Rect = { x: area.x, y: top, width: area.width, height: windowBottom - top };

  const rowsTop = top + gap;
  const rows = windowBottom - gap - rowsTop - gap * 2;
  const chips = options.neutralArea ? CHIP_ROW : 0;
  const restSchemes = clamp(clamp(64, rows - ROWS_UNDER_SCHEMES, SCHEMES_MIN_HEIGHT), rows * 0.17, 190) + chips;
  const evenRow = Math.round((rows - restSchemes) * 0.5);
  const wide = isWideTable(input.viewport);
  // Two piles, one over the other: with width to spare they are as wide as the row's height makes them.
  const widestPile = wide ? Math.max(84, Math.floor(((evenRow - gap) / 2) * CARD_ASPECT)) : 84;
  const pileWidth = clamp(56, fieldWidth * 0.075, widestPile);
  const playWidth = rowWidth - pileWidth - gap;
  // Only where two rows come of it: larger cards need more height than this.
  const underRows = rows - restSchemes - TWO_ROWS;
  const spares = underRows >= ENEMY_ROW_KEEP && playWidth >= TWO_ROWS_WIDTH && scaleOf(options) <= 1;
  const restEnemies = spares ? Math.min(evenRow, underRows) : evenRow;
  const playerRow = rows - restSchemes - restEnemies;
  // A group of the villain's that is out takes height from the villain's other row, never from yours.
  const rest = { schemes: restSchemes, enemies: restEnemies };
  // The two places with a group out: the schemes' row and the villain's cards under it.
  const placesWith = (out: VillainPlace | null) => {
    const side = villainRowOf(out);
    const { schemes, enemies } = villainRows(rest, side, { rows, chips });
    const clear = side === "schemes" ? OPEN_CLEAR : 0;
    const row = { y: rowsTop + schemes + gap, height: enemies };
    return {
      threat: { x: fieldLeft + clear, y: rowsTop, width: fieldWidth - clear * 2, height: schemes },
      // Turned round, so that the villain's cards begin at his own side of the table.
      ...mirrorBlocks(
        {
          encounter: { ...row, x: rowLeft, width: pileWidth },
          enemies: { ...row, x: rowLeft + pileWidth + gap, width: rowWidth - pileWidth - gap },
        },
        ["encounter", "enemies"],
      ),
    };
  };
  const content = options.villainRow;
  const stays = content && roomToOpen(options) ? groupsThatStay(content, placesWith, options.minionLayout, wide) : [];
  const wanted = roomToOpen(options) ? villainPlaceOf(options.openGroup?.group) : null;
  const places = placesWith(wanted && stays.includes(wanted) ? null : wanted);
  const schemes = places.threat.height;
  const enemyRow = places.enemies.height;
  const enemyTop = rowsTop + schemes + gap;
  const playerTop = enemyTop + enemyRow + gap;

  const sheetTop = Math.max(rowsTop, Math.min(playerTop, bottom - SHEET_MIN_HEIGHT));

  const basicsHeight = actionBarHeight("phone") + 4;
  const infoHeight = clamp(132, area.height * 0.26, 260);
  // The other heroes stand down the left under yours, so your side gives up its lower half.
  const team = options.playerCount > 1;
  // On a small table with the villain phase along its foot your numbers need more than half, and the others give it.
  const heroShare = Math.max(Math.round((bottom - top) * 0.56), basicsHeight + infoHeight);
  const heroBottom = team ? Math.min(top + heroShare, bottom - TEAM_MIN_HEIGHT - gap * 2) : bottom;
  const heroRect: Rect = { x: area.x, y: top, width: sideWidth, height: heroBottom - top };
  const villainRect: Rect = { x: right - sideWidth, y: top, width: sideWidth, height: bottom - top };
  const basics: Rect = {
    x: area.x,
    y: heroBottom - basicsHeight,
    width: sideWidth - lean,
    height: basicsHeight,
  };
  const sides: TableSides = {
    hero: {
      rect: heroRect,
      info: { x: area.x + gap, y: basics.y - infoHeight, width: sideWidth - lean - gap * 2, height: infoHeight },
      lean: { edge: "right", by: lean },
      ...sideCard(input.stored),
    },
    villain: {
      rect: villainRect,
      info: {
        x: villainRect.x + lean + gap,
        y: (replay ? bottom : prompt.y) - gap - infoHeight,
        width: sideWidth - lean - gap * 2,
        height: infoHeight,
      },
      lean: { edge: "left", by: lean },
      ...sideCard(input.stored),
    },
  };
  const { info } = sides.villain;
  const clearX = Math.min(info.x, commitBarLayout(actionBar, "none").endTurn.x);

  return {
    zones: {
      chrome,
      tabs: null,
      // Opened, the side schemes' heading stands at the row's very end: clear of the side's leaning edge there.
      threat: places.threat,
      encounter: places.encounter,
      enemies: places.enemies,
      me: heroRect,
      villain: villainRect,
      // The villain phase's handle stands on the table's right edge, over the villain's side: this has nothing to clear.
      playArea: { x: rowLeft, y: playerTop, width: playWidth, height: playerRow },
      myPiles: { x: rowLeft + rowWidth - pileWidth, y: playerTop, width: pileWidth, height: playerRow },
      team: team
        ? { x: area.x + gap, y: heroBottom + gap, width: sideWidth - lean - gap, height: bottom - heroBottom - gap * 2 }
        : null,
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: tableWindow.height,
    looseCards: true,
    tableScale: 1,
    sides,
    cardGroups: {
      opens: roomToOpen(options),
      alliesWhole: true,
      foldsForSchemes: true,
      ...(stays.length > 0 ? { stays } : {}),
    },
    minions: { choice: options.minionLayout ?? "auto", compact: false },
    schemesAcross: true,
    teamStacked: true,
    // At the top of the field, so no face goes under a warning.
    warnings: { x: fieldLeft, y: rowsTop, width: fieldWidth, height: rows },
    basics,
    ...(replay ? {} : { prompt }),
    // A question beside its card stands left of the villain's health and numbers, and of End turn under them.
    ...(replay ? {} : { questionKeepClear: { ...info, x: clearX, width: info.x + info.width - clearX } }),
    // Between the two sides, so neither face or health bar goes under it, and short of the bar's buttons.
    playSheet: { x: fieldLeft, y: sheetTop, width: hand.width, height: bottom - sheetTop },
  };
}

/** The least the two faces, the schemes and two rows of cards need. */
const UPRIGHT_MIN_HEIGHT = 460;
/** The tallest the two faces get. Whatever their height, they are wider than tall and say their stats as chips. */
const FACES_MIN = 150;
const FACES_MAX = 320;
/** The least height of the other heroes' tags under your cards. */
const TEAM_MIN_HEIGHT = 64;

function uprightZones(input: PlaceInput): PlacedZones {
  const { formFactor, options } = input;
  const replay = options.replay ? replayStrip(input.area) : null;
  const area = replay?.above ?? input.area;
  const gutter = GUTTER[formFactor];
  const gap = Math.round(gutter * 0.75);
  const chrome = chromeOf(input);
  const top = chrome.y + chrome.height + (options.replayBar ?? 0);
  const bottom = area.y + area.height;
  // With the villain phase out the bar only pays and says whose turn it is: one row.
  const barHeight = replay
    ? 0
    : options.villainFoot
      ? actionBarHeight("desktop")
      : options.replayBar
        ? 0
        : actionBarHeight(area.width < SLIM_UNDER ? "phone" : formFactor);
  const actionBar: Rect = replay?.bar ?? { x: area.x, y: bottom - barHeight, width: area.width, height: barHeight };
  const usualHand = clamp(120, area.height * 0.17, 230);
  // A tall villain phase under a full table leaves less than its cards can be read in: then it scrolls.
  const team = options.playerCount > 1;
  const teamNeeds = team ? TEAM_MIN_HEIGHT + gap : 0;
  const chips = options.neutralArea ? CHIP_ROW : 0;
  const usualHeight = Math.max(
    bottom - barHeight - usualHand - top,
    UPRIGHT_MIN_HEIGHT + Math.round((teamNeeds + chips) / 0.71),
  );
  const usualFaces = clamp(FACES_MIN, usualHeight * 0.29, FACES_MAX);
  // Larger cards make the hand taller, out of the faces alone: the rows keep their height, and the table stays still.
  const handHeight = Math.min(
    scaledHand(usualHand, scaleOf(options), area.height, 0.24),
    usualHand + usualFaces - FACES_MIN,
  );
  const facesHeight = usualFaces - (handHeight - usualHand);
  const tableHeight = usualHeight - (handHeight - usualHand);
  const hand: Rect = { x: area.x, y: bottom - barHeight - handHeight, width: area.width, height: handHeight };
  const tableWindow: Rect = { x: area.x, y: top, width: area.width, height: hand.y - top };

  const middle = area.x + Math.round(area.width / 2);
  const lean = Math.round(area.width * 0.055);
  const infoHeight = clamp(110, facesHeight * 0.62, 180);
  const infoTop = top + facesHeight - infoHeight;
  const heroRect: Rect = { x: area.x, y: top, width: middle - area.x + lean / 2 - 2, height: facesHeight };
  const villainX = middle - lean / 2 + 2;
  const villainRect: Rect = { x: villainX, y: top, width: area.x + area.width - villainX, height: facesHeight };

  const left = area.x + gutter;
  const usable = area.width - gutter * 2;
  // With other heroes at the table the rows under the faces have none to spare.
  const peek = team ? 0 : footPeek(input.stored, tableHeight);
  const card = team ? {} : faceCard(input.stored, tableHeight);
  const schemesTop = top + facesHeight + gap + peek;
  // Under the faces: the schemes, then a play area over its piles and, with a team, the other heroes.
  const underFaces = tableHeight - facesHeight - peek - gap * 3;
  const cardsNeed = 56 + gap + 48 + teamNeeds;
  const schemesMin = clamp(64, underFaces - cardsNeed, SCHEMES_MIN_HEIGHT);
  const schemesHeight = clamp(schemesMin, usualHeight * 0.13, 130) + chips;
  const cardsTop = schemesTop + schemesHeight + gap;
  const cardsHeight = top + tableHeight - gap - cardsTop;
  const half = Math.round((usable - gutter) / 2);
  const pileHeight = clamp(56, cardsHeight * 0.18, 96);
  const teamHeight = team ? clamp(TEAM_MIN_HEIGHT, cardsHeight * 0.24, 150) : 0;
  // The sheet of every card in play takes the full width, and never rises over the faces.
  const sheetTop = Math.max(top + facesHeight, Math.min(cardsTop, bottom - SHEET_MIN_HEIGHT));
  // What the review handle on the right edge sits beside stops short of it (#227, #1375).
  const enemySide = half - (options.reviewHandle ?? 0);

  return {
    zones: {
      chrome,
      tabs: null,
      threat: { x: left, y: schemesTop, width: usable, height: schemesHeight },
      me: heroRect,
      villain: villainRect,
      playArea: {
        x: left,
        y: cardsTop,
        width: half,
        height: cardsHeight - pileHeight - gap - (team ? teamHeight + gap : 0),
      },
      // Level with the encounter piles when nobody else is at the table.
      myPiles: {
        x: left,
        y: cardsTop + cardsHeight - pileHeight - (team ? teamHeight + gap : 0),
        width: half,
        height: pileHeight,
      },
      team: team ? { x: left, y: cardsTop + cardsHeight - teamHeight, width: half, height: teamHeight } : null,
      enemies: {
        x: left + half + gutter,
        y: cardsTop,
        width: enemySide,
        height: cardsHeight - pileHeight - gap,
      },
      encounter: {
        x: left + half + gutter,
        y: cardsTop + cardsHeight - pileHeight,
        width: enemySide,
        height: pileHeight,
      },
      hand,
      actionBar,
    },
    tableWindow,
    contentHeight: tableHeight,
    playSheet: { x: area.x, y: sheetTop, width: area.width, height: bottom - sheetTop },
    looseCards: true,
    tableScale: 1,
    schemesAcross: true,
    // A wide table squeezed by what is docked beside it keeps its crowded cards in groups. A tablet held upright takes
    // the small table's groups over these (`withSmallGroups`).
    cardGroups: { opens: false, alliesWhole: true },
    minions: { choice: options.minionLayout ?? "auto", compact: false },
    // Over the row of buttons, from edge to edge.
    ...(options.replay || options.replayBar ? {} : { prompt: actionBar }),
    sides: {
      hero: {
        rect: heroRect,
        info: { x: left, y: infoTop, width: middle - lean / 2 - gap - left, height: infoHeight },
        lean: { edge: "right", by: lean },
        chipsUnder: FACES_MAX + 1,
        ...card,
      },
      villain: {
        rect: villainRect,
        info: {
          x: middle + lean / 2 + gap,
          y: infoTop,
          width: area.x + area.width - gutter - (middle + lean / 2 + gap),
          height: infoHeight,
        },
        lean: { edge: "left", by: lean },
        chipsUnder: FACES_MAX + 1,
        ...card,
      },
    },
  };
}
