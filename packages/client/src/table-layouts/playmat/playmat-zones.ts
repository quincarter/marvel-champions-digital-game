/**
 * Where the cards lie on the two mats, from the design canvas (`Playmat-desktop`, `Playmat-tablet`,
 * `Playmat-tablet-tall`): the villain's mat above, the player's below, the hand between the buttons under them.
 */

import { VILLAIN_OPEN_DOCK } from "../../view/loose-villain-panel-layout.js";
import {
  CARD_ASPECT,
  CHROME_HEIGHT,
  isShortTable,
  rectsOverlap,
  scaledHand,
  scaleOf,
  type BoardLayout,
  type Rect,
} from "../../view/layout.js";
import { isPlayGroup } from "../../view/play-sheet.js";
import { roomToOpen, villainPlaceOf } from "../../view/stack-state.js";
import { rectHull } from "../../view/rect-hull.js";
import { overReplay } from "../over-replay.js";
import type { PlacedZones, PlaceInput, UngroupedZones } from "../table-layout.js";
import { withSmallGroups } from "../small-groups.js";
import { PHONE } from "./phone-zones.js";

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

/** What an upright tablet's four rows are built from. */
interface UprightMetrics {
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
/**
 * How the villain's mat shares its width out: the schemes' part of it at rest, and while one of its groups is fanned
 * out where it lies. What is attached to the villain fans out in his own part, `beside` his card.
 */
const SHARES = { desktop: 0.44, tablet: 0.27, schemes: 0.66, enemies: 0.18, attached: 0.2, beside: 0.3 } as const;
/** The villain's card beside a fanned out group. */
const SMALL_VILLAIN = { height: 0.5, least: 118, share: 0.1 } as const;

/** The compact player row's height under a tall villain band. */
const COMPACT_ROW = { min: 72, max: 96 } as const;
const NEUTRAL_AREA_FLOOR = 270;
const ENEMIES_MIN_WIDTH = 48;
/** Beside opened side schemes: two of the minions' tiles in a row, each with its numbers. */
const TILE_PAIR = 128;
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
  const zones = {
    ...placed.zones,
    me: { ...me, width },
    playArea: { ...playArea, x: playArea.x + grown, width: playArea.width - grown },
    ...(myPiles && myPiles.x === me.x ? { myPiles: { ...myPiles, width } } : {}),
  };
  return { ...placed, zones };
}

/**
 * `place`, with every zone but the hero's (`widerHero`) as wide as it is at the Standard card size: a larger one makes
 * the rows of a tablet held sideways taller, so its table scrolls (a desktop's keeps its height, and only the hand's
 * cards grow).
 * The villain, the hero and the piles would otherwise widen with their cards, and leave the rows beside them less.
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

/**
 * The table held sideways or on a desktop: each mat one row of cards, the piles at its right end. A group that is out
 * takes most of its own mat's width; the mats themselves never change size.
 */
const wideRows = standardWidths(({ formFactor, area, viewport, options }) => {
  const { edge, between, pad, gap } = formFactor === "desktop" ? WIDE : TABLET;
  const scale = scaleOf(options);
  const chrome: Rect = { ...viewport, height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0) };
  const bottom = area.y + area.height;
  const baseHand = Math.min(area.height > 1100 ? 320 : 180, Math.max(136, Math.round(area.height * 0.18)));
  const tablet = formFactor === "tabletLandscape";
  const open = roomToOpen(options) ? villainPlaceOf(options.openGroup?.group) : null;
  // A desktop keeps the whole table on screen at every Card size: the mats fill the screen already, so only the hand's
  // cards grow, their feet going further off the bottom (`handSink`). A tablet held sideways scrolls instead.
  const growth = formFactor === "desktop" ? 1 : scale;
  const handHeight = scaledHand(baseHand, growth, area.height, 0.3);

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
  const tableHeight = Math.round((bottom - baseHand - top - between / 2) * growth);

  // A tall docked villain phase leaves the player's mat one row of thumbnails, as it does any table.
  const grow = options.villainBand?.tall ? Math.min(1, Math.max(0, options.villainBand.grow ?? 1)) : 0;
  const compactHeight = Math.min(COMPACT_ROW.max, Math.max(COMPACT_ROW.min, Math.round(tableHeight * 0.17)));
  const usual = Math.max(
    Math.round((tableHeight - between) / 2),
    options.neutralArea ? Math.min(NEUTRAL_AREA_FLOOR, Math.round(tableHeight * 0.6)) : 0,
  );
  const villainMat = Math.round(usual + (tableHeight - compactHeight - between - usual) * grow);
  const heroMat = tableHeight - villainMat - between;
  const compact = grow >= 0.5;

  const left = area.x + edge + pad;
  const right = area.x + area.width - edge - pad;
  const matRow = { y: top + pad, height: villainMat - pad * 2 };
  const pilesWidth = Math.min(cardWidth((matRow.height - 12) / 2), Math.max(44, Math.round((right - left) * 0.058)));
  const encounter: Rect = { x: right - pilesWidth, ...matRow, width: pilesWidth };
  const inner = right - left;
  const wide = cardWidth(matRow.height);
  const small = Math.min(
    matRow.height * SMALL_VILLAIN.height,
    Math.max(SMALL_VILLAIN.least, inner * SMALL_VILLAIN.share),
  );
  const villainWidth = Math.round(
    open === "attached"
      ? Math.min(wide, inner * 0.18) + inner * SHARES.beside
      : open
        ? small
        : Math.min(wide, inner * (tablet ? 0.18 : 0.24)),
  );
  // Between docked panels the schemes give way first, so the enemies keep a readable strip.
  const threatRoom = encounter.x - left - villainWidth - gap * 3 - (open === "schemes" ? TILE_PAIR : ENEMIES_MIN_WIDTH);
  const threat: Rect = {
    x: left,
    ...matRow,
    width: Math.min(threatRoom, Math.round(inner * SHARES[open ?? (tablet ? "tablet" : "desktop")])),
  };
  const villain: Rect = { x: threat.x + threat.width + gap, ...matRow, width: villainWidth };
  const enemiesX = villain.x + villain.width + gap;
  const enemies: Rect = { x: enemiesX, ...matRow, width: encounter.x - gap - enemiesX };

  const heroPad = compact ? 4 : pad;
  const heroRow = { y: top + villainMat + between + heroPad, height: heroMat - heroPad * 2 };
  // The other heroes' tags stand past the end of the player's mat, which the review handle also keeps clear of.
  const teamWidth = Math.round(Math.min((options.playerCount - 1) * 70, (right - left) * 0.2));
  const matRight = right - (options.reviewHandle ?? 0) - (teamWidth > 0 ? teamWidth + pad + between : 0);
  const team: Rect | null = teamWidth > 0 ? { x: matRight + pad + between, ...heroRow, width: teamWidth + pad } : null;
  const me: Rect = {
    x: left,
    ...heroRow,
    width: Math.round(Math.min(compact ? 200 : cardWidth(heroRow.height), (matRight - left) * 0.3)),
  };
  const myPiles: Rect | null = compact ? null : { x: matRight - pilesWidth, ...heroRow, width: pilesWidth };
  const playX = me.x + me.width + gap;
  const playWidth = (myPiles ? myPiles.x - gap : matRight) - playX;
  const playArea: Rect = { x: playX, ...heroRow, width: playWidth };

  return {
    zones: { chrome, tabs: null, threat, villain, enemies, encounter, me, playArea, myPiles, team, hand, actionBar },
    tableWindow,
    contentHeight: top + tableHeight + between / 2 - windowTop,
    looseCards: true,
    tableScale: growth,
    basics,
    // An open mode asks in the corner over Undo and End turn, as tall as the hand's band; a question with more choices
    // than that holds spreads over the hand, never up over the cards in play, as only pictures of forms do
    // (`form-box-layout.ts`). A replay never asks.
    ...(options.replay || options.replayBar ? {} : { prompt: { ...actionBar, reach } }),
    ...(compact ? { compactPlayerRow: true } : {}),
    cardGroups: { opens: roomToOpen(options) },
  };
});

export const wideZones = overReplay(wideRows);

/**
 * A tablet held upright: each mat as wide as the screen, two rows of tiles on each as on a phone, the hand over the
 * buttons. Its card groups are the small table's (`../small-groups.ts`).
 */
const tallRows = (input: PlaceInput): PlacedZones => {
  const { formFactor, area, viewport, options } = input;
  const { between } = UPRIGHT_TABLET;
  const scale = scaleOf(options);
  const chrome: Rect = { ...viewport, height: CHROME_HEIGHT[formFactor] + (options.chromeExtra ?? 0) };
  const bottom = area.y + area.height;
  // A replay's transport stands at the top and has no use for the buttons under the hand.
  // Neither has a replay: its strip has the foot, and the hero's own card carries the numbers.
  const barHeight = options.replayBar || options.replay ? 0 : 84;
  const baseHand = Math.min(260, Math.max(150, Math.round(area.height * 0.17)));
  const handHeight = scaledHand(baseHand, scale, area.height, 0.3);
  const basicsWidth = Math.round(area.width * 0.55);
  const basics: Rect = { x: area.x, y: bottom - barHeight, width: basicsWidth, height: barHeight };
  const actionBar: Rect = { ...basics, x: area.x + basicsWidth, width: area.width - basicsWidth };
  const hand: Rect = { x: area.x, y: actionBar.y - handHeight, width: area.width, height: handHeight };

  const windowTop = chrome.y + chrome.height + (options.replayBar ?? 0);
  const tableWindow: Rect = { x: area.x, y: windowTop, width: area.width, height: hand.y - windowTop };
  const top = windowTop + between / 2;
  const fits = Math.round((actionBar.y - baseHand - top - between / 2) * scale);
  // The short dock, opened or not, leaves the whole table on screen; only a fully grown one makes it scroll.
  const tableHeight = (options.villainFoot ?? 0) > VILLAIN_OPEN_DOCK ? Math.max(DOCKED_TABLE_FLOOR, fits) : fits;
  const placed: UngroupedZones = {
    ...uprightRows(UPRIGHT_TABLET, {
      top,
      height: tableHeight,
      area,
      teamHeight: options.playerCount > 1 ? 56 : 0,
      handle: options.reviewHandle ?? 0,
      fixed: { chrome, tabs: null, hand, actionBar },
    }),
    tableWindow,
    contentHeight: top + tableHeight + between / 2 - windowTop,
    ...(options.replay ? {} : { basics }),
    // Held upright the corner is one row of buttons, so the box takes the whole row under the hand, where it lies
    // over no card (`view/prompt-box-layout.ts` sets a short wide box's words beside its buttons).
    ...(options.replay || options.replayBar ? {} : { prompt: { ...basics, width: area.width } }),
  };
  return withSmallGroups(placed, input);
};

export const tallZones = overReplay(tallRows);

/** The mat under `zones`, `pad` wider than them on every side; null when none of them is shown. */
function matUnder(zones: readonly (Rect | null)[], pad: number): Rect | null {
  const shown = zones.filter((zone) => zone !== null);
  if (shown.length === 0) return null;
  const { x, y, width, height } = rectHull(shown);
  return { x: x - pad, y: y - pad, width: width + pad * 2, height: height + pad * 2 };
}

/**
 * The two mats under the cards as they lie now, scrolled with them. Null while an open log covers the table. `lent` is
 * the part of the player's mat a fanned out group of the villain's lies on, which shows the villain's mat under it.
 */
export function matRects({ formFactor, viewport, zones, compactPlayerRow, opened }: BoardLayout): {
  readonly villain: Rect | null;
  readonly hero: Rect | null;
  readonly lent: Rect | null;
} {
  const phone = formFactor === "phone" || formFactor === "phoneLandscape" || isShortTable(viewport);
  const { pad } = phone ? PHONE : formFactor === "desktop" ? WIDE : TABLET;
  // The other heroes' tags lie on the player's mat where it is as wide as their row.
  const upright = phone || formFactor === "tabletPortrait";
  const villain = matUnder([zones.threat, zones.villain, zones.enemies, zones.encounter], pad);
  const own = (row: Rect | null): Rect | null =>
    matUnder([zones.me, zones.playArea, zones.myPiles, upright ? zones.team : null, row], compactPlayerRow ? 4 : pad);
  // Your own opened group lies on your mat, which never grows over the villain's.
  const mine = opened && isPlayGroup(opened.group) ? opened.rect : null;
  const grown = own(mine);
  const hero = grown && villain && rectsOverlap(grown, villain) ? own(null) : grown;
  const lent = opened && !mine && hero && rectsOverlap(opened.rect, hero) ? matUnder([opened.rect], pad / 2) : null;
  return { villain, hero, lent };
}

/** An upright tablet's four rows: a phone's have less room, and give way otherwise (`phone-zones.ts`). */
function uprightRows(
  metrics: UprightMetrics,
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
): Pick<PlacedZones, "zones"> {
  const { edge, between, pad, gap, pilesWidth } = metrics;
  const left = area.x + edge + pad;
  const right = area.x + area.width - edge - pad;
  const width = right - left;
  const own = right - handle - left;
  const spent = between + pad * 4 + gap * 2 + (teamHeight > 0 ? teamHeight + gap : 0);
  const share = (height - spent) / metrics.rows.reduce((sum, weight) => sum + weight, 0);
  let y = top + pad;
  const [upper, lower, hero, rest] = metrics.rows.map((weight, row): Rect => {
    if (row === 2) y += pad + between + pad - gap;
    const at: Rect = { x: left, y, width: row > 1 ? own : width, height: Math.round(share * weight) };
    y += at.height + gap;
    return at;
  }) as [Rect, Rect, Rect, Rect];
  const villainWidth = Math.round(
    Math.min(width * metrics.villainShare, Math.max(metrics.villainLeast, upper.height * CARD_ASPECT)),
  );
  const villain: Rect = { ...upper, x: right - villainWidth, width: villainWidth };
  const encounter: Rect = { ...lower, x: right - pilesWidth, width: pilesWidth };
  const enemies: Rect = { ...lower, width: encounter.x - gap - left };
  const myPiles: Rect = { ...rest, x: rest.x + rest.width - pilesWidth, width: pilesWidth };
  return {
    zones: {
      ...fixed,
      threat: { ...upper, width: villain.x - gap - left },
      villain,
      enemies,
      encounter,
      me: { ...hero, width: Math.round(width * metrics.heroShare) },
      playArea: { ...hero, height: rest.y + rest.height - hero.y },
      myPiles,
      team: teamHeight > 0 ? { x: left, y, width: own, height: teamHeight } : null,
    },
  };
}
