/**
 * The other heroes as tags on loose cards, as pure geometry; `scenes/board/loose/team.ts` draws into it. Three shapes:
 * tall ones standing side by side in a narrow column, rows in a low wide strip, and stacked ones where a tag is too
 * narrow or too square for a row. A part that does not fit is null, and `tagWords` says it in words instead. `form`,
 * and on a narrow tag the statuses, counts and rings, lie over the portrait.
 */

import { dealtPileParts } from "./dealt-pile.js";
import type { Rect } from "./layout.js";
import type { TagRoom } from "./picture-tile.js";
import { boardTokenSize, boardTokenSpot } from "./token-spot.js";

const TAG_GAP = 8;
const COLUMN_GAP = 2;
const TAG_MAX_WIDTH = 62;
const WIDE_MAX_WIDTH = 360;
/** At least this tall, a rect holds standing tags: the name's column then always has room. */
const TALL_MIN = 250;
/** Several standing tags narrower than this would cut every word. */
const TALL_MIN_WIDTH = 40;
/** Under this width a tag is stacked, never a row. */
const ROW_MIN_WIDTH = 110;
/** Under this width a row has one button slot only. */
const TWO_BUTTONS_FROM = 200;
/** What a row keeps for its words, and the smallest portrait beside them. */
const ROW_TEXT_MIN = 64;
const ROW_PORTRAIT_MIN = 36;

export type TagOrientation = "tall" | "wide";

export function looseTeamTags(rect: Rect, count: number): { orientation: TagOrientation; tags: readonly Rect[] } {
  const stand = rect.height >= TALL_MIN && (count < 2 || rect.width / count >= TALL_MIN_WIDTH);
  const orientation: TagOrientation = stand ? "tall" : "wide";
  if (count <= 0) return { orientation, tags: [] };
  const gap = Math.min(TAG_GAP, rect.width / count / 8);
  // A narrow column with no room for standing tags: the same rows, one over another.
  if (orientation === "wide" && rect.height > rect.width) {
    const height = Math.floor((rect.height - COLUMN_GAP * (count - 1)) / count);
    const tags = Array.from({ length: count }, (_unused, index) => ({
      ...rect,
      y: Math.round(rect.y + index * (height + COLUMN_GAP)),
      height,
    }));
    return { orientation, tags };
  }
  const max = orientation === "tall" ? TAG_MAX_WIDTH : WIDE_MAX_WIDTH;
  const width = Math.min(max, Math.floor((rect.width - gap * (count - 1)) / count));
  const tags = Array.from({ length: count }, (_unused, index) => ({
    x: Math.round(rect.x + index * (width + gap)),
    y: rect.y,
    width,
    height: rect.height,
  }));
  return { orientation, tags };
}

/** The tallest a stacked tile gets: two heroes' tiles in a tall zone stay tiles. */
const STACKED_MAX = 124;

/**
 * Tiles as wide as `rect`, one under another from its top, for a layout that asks for them (`BoardLayout.teamStacked`):
 * a rect this size could as well hold standing tags.
 */
export function stackedTeamTags(rect: Rect, count: number): readonly Rect[] {
  if (count <= 0) return [];
  const height = Math.min(STACKED_MAX, Math.floor((rect.height - TAG_GAP * (count - 1)) / count));
  return Array.from({ length: count }, (_unused, index) => ({
    ...rect,
    y: rect.y + index * (height + TAG_GAP),
    height,
  }));
}

export interface TagNeeds {
  readonly view: boolean;
  readonly act: boolean;
  /** Cards of this seat's that may be used now. */
  readonly usable: boolean;
  readonly minions: boolean;
  readonly statuses: boolean;
  readonly thumb: boolean;
  readonly turn: boolean;
  /** How many Team-Up rings this seat wears. */
  readonly rings: number;
  /** Facedown encounter cards are dealt to this seat. */
  readonly dealt: boolean;
  /** The size a button's pad or keyboard glyph would draw at and which buttons wear one, or null when none does. */
  readonly glyph: {
    readonly width: number;
    readonly height: number;
    readonly view: boolean;
    readonly act: boolean;
  } | null;
  readonly firstPlayer: boolean;
}

export interface TagParts {
  readonly portrait: Rect;
  /** Hero or alter-ego, across the portrait's foot; always shown. */
  readonly form: Rect;
  readonly name: Rect | null;
  readonly hp: Rect;
  readonly hand: Rect | null;
  readonly turn: Rect | null;
  readonly minions: Rect | null;
  readonly statuses: Rect | null;
  readonly thumb: Rect | null;
  /** A place of its own for each Team-Up ring, or none where `ringMark` stands for them. */
  readonly rings: readonly Rect[];
  /** One mark over the portrait that opens the first pair, where the rings have no room to be pressed apart. */
  readonly ringMark: Rect | null;
  /** A count of what is on the hero, where there is no line to write it on. */
  readonly more: Rect | null;
  /** The hand count carries the turn's mark, there being no line or plate for the word. */
  readonly turnOnHand: boolean;
  /** What the dealt pile is anchored on (`dealtPileParts(anchor, "card")`), where the portrait holds one. */
  readonly pile: Rect | null;
  /** A count of dealt cards over the portrait, where there is neither a pile nor a line of words. */
  readonly dealt: Rect | null;
  readonly usable: Rect | null;
  readonly view: Rect | null;
  readonly act: Rect | null;
  /** Where a touch counts for Act and for the usable cards: larger than what is drawn. */
  readonly actHit: Rect | null;
  readonly usableHit: Rect | null;
  /** A line of small words: what `tagWords` returns. A tall tag has none, and writes them beside the name. */
  readonly info: Rect | null;
  readonly glyphs: boolean;
  /** Darkened under the words that lie over the picture. */
  readonly shade?: Rect;
}

/** The facts a tag shows, each in its own part or, failing that, in words. */
export interface TagFacts {
  readonly turn: string | null;
  readonly hand: string;
  readonly minions: string | null;
  readonly statuses: readonly string[];
  readonly dealt: string | null;
  /** Attachments, lasting effects, borrowed cards, the shown top card, Team-Up: words only. */
  readonly rest: readonly string[];
}

export function tagWords(parts: TagParts, facts: TagFacts): string[] {
  return [
    // Minions and statuses first: a short line is cut from its end.
    ...(facts.minions && !parts.minions ? [facts.minions] : []),
    ...(parts.statuses ? [] : facts.statuses),
    ...(facts.dealt && !parts.pile && !parts.dealt ? [facts.dealt] : []),
    ...(facts.turn && !parts.turn ? [facts.turn] : []),
    ...(parts.hand ? [] : [facts.hand]),
    ...facts.rest,
  ];
}

const PAD = 4;
const BUTTON = 24;
const NAME_MIN = 56;
/** A tall tag's top, kept clear for the first player token on the tag that holds it. */
const TOKEN_BAND = 24;
const FORM = 12;
/** A stacked tag's line of hit points, and the least of it on a very short one. */
const STRIP_HP = 20;
const STRIP_HP_LOW = 16;
/** What a stacked tag keeps for a name lying across its portrait: the form strip and the name. */
const NAME_ON = FORM + 13;
/** Narrower than this, two marks side by side are too thin to read: they stand one under another. */
const MARKS_NARROW = 48;
const MARK_LINE_LEAST = 9;
/** The narrowest a mark on a shared line still reads at. */
const MARK_LEAST = 10;
/** A dealt pile's height over its anchor (`view/dealt-pile.ts`), which a portrait must hold above the form strip. */
const PILE = 46;

const formOn = (portrait: Rect): Rect => ({ ...portrait, y: portrait.y + portrait.height - FORM, height: FORM });

/** The anchor that puts `dealtPileParts(anchor, "card")` just above the form strip, or null where it cannot fit. */
function pileOn(portrait: Rect): Rect | null {
  if (portrait.height - FORM < PILE - 2 || portrait.width < 40) return null;
  return { x: portrait.x, y: portrait.y + portrait.height - FORM - PILE, width: portrait.width, height: 30 };
}

/** Small marks side by side in `strip`, each taking its share of the width; a null weight leaves its place null. */
function across(strip: Rect, weights: readonly number[]): (Rect | null)[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let x = strip.x;
  return weights.map((weight) => {
    if (weight <= 0) return null;
    const width = Math.floor((strip.width * weight) / total);
    const at = { x, y: strip.y, width: width - 1, height: strip.height };
    x += width;
    return at;
  });
}

/**
 * What a portrait holds above `foot` px of its bottom: a line or two of small marks, each taking its share by weight,
 * and under them, where there is height, the attachment's picture at the right.
 */
function marksOn(
  portrait: Rect,
  foot: number,
  first: readonly number[],
  second: readonly number[],
  thumb: boolean,
): { first: (Rect | null)[]; second: (Rect | null)[]; thumb: Rect | null } {
  const free = portrait.height - foot;
  const line = (y: number, height: number): Rect => ({ x: portrait.x, y, width: portrait.width, height });
  const two = free >= 24 && second.some((weight) => weight > 0);
  const [a, b] = two
    ? [across(line(portrait.y, 12), first), across(line(portrait.y + 12, 12), second)]
    : ((all) => [all.slice(0, first.length), all.slice(first.length)])(
        across(line(portrait.y, Math.min(14, free)), [...first, ...second]),
      );
  const under = two ? 25 : 15;
  const height = Math.min(40, free - under);
  return {
    first: a!,
    second: b!,
    thumb:
      thumb && height >= 24 ? { x: portrait.x + portrait.width - 28, y: portrait.y + under, width: 28, height } : null,
  };
}

export function tallTagParts(tag: Rect, needs: TagNeeds): TagParts {
  const x = tag.x + PAD;
  const width = tag.width - PAD * 2;
  // What a short tag gives up first, in this order, until the name has its room.
  const drops = ["thumb", "hand", "glyphs", "rings", "view", "turn", "portrait"] as const;
  for (let dropped = 0; ; dropped++) {
    const gone = new Set<string>(drops.slice(0, dropped));
    const glyph = needs.glyph && needs.glyph.width <= tag.width && !gone.has("glyphs") ? needs.glyph : null;
    let bottom = tag.y + tag.height - PAD;
    const foot = (height: number, gap = 2): Rect => {
      bottom -= height;
      const at = { x, y: bottom, width, height };
      bottom -= gap;
      return at;
    };
    const button = (wanted: boolean, wears?: boolean): Rect | null =>
      wanted ? foot(BUTTON, glyph && wears ? glyph.height + 4 : 3) : null;
    const act = button(needs.act, glyph?.act);
    const view = button(needs.view && !gone.has("view"), glyph?.view);
    const usable = needs.usable ? foot(BUTTON) : null;
    const hp = foot(34);
    const hand = gone.has("hand") ? null : foot(13);
    const turn = needs.turn && !gone.has("turn") ? foot(16) : null;

    let top = tag.y + PAD + (needs.firstPlayer ? TOKEN_BAND : 0);
    const head = (height: number, gap = 2): Rect => {
      const at = { x, y: top, width, height };
      top += height + gap;
      return at;
    };
    const side = Math.min(width, gone.has("portrait") ? 32 : 56);
    const portrait = { ...head(side), x: tag.x + Math.round((tag.width - side) / 2), width: side };
    const minions = needs.minions ? head(26) : null;
    const statuses = needs.statuses ? head(18) : null;
    const thumb = needs.thumb && !gone.has("thumb") ? head(44) : null;
    const rings = gone.has("rings") ? [] : Array.from({ length: needs.rings }, () => head(30));
    if (bottom - top < NAME_MIN && dropped < drops.length) continue;
    const room = bottom - top;
    // What has no row of its own lies over the portrait, above the form strip.
    const noRings = needs.rings > 0 && rings.length === 0;
    const bare = !noRings && !(hand === null) && !(needs.thumb && thumb === null);
    const pile = needs.dealt && bare ? pileOn(portrait) : null;
    const on = marksOn(
      portrait,
      FORM,
      [noRings ? 1 : 0, hand ? 0 : 1, needs.dealt && !pile ? 1 : 0],
      [],
      needs.thumb && thumb === null,
    );
    return {
      portrait,
      form: formOn(portrait),
      name: room >= 20 ? { x, y: top, width, height: room } : null,
      hp,
      hand: hand ?? on.first[1] ?? null,
      turn,
      minions,
      statuses,
      thumb: thumb ?? on.thumb,
      rings,
      ringMark: on.first[0] ?? null,
      more: null,
      // A turn plate given up for height leaves its mark on the hand count.
      turnOnHand: needs.turn && turn === null && hand === null,
      pile,
      dealt: on.first[2] ?? null,
      usable,
      view,
      act,
      // Buttons here are full size; the gaps round them are the margin.
      actHit: act && { ...act, height: tag.y + tag.height - act.y },
      usableHit: usable && { ...usable, y: usable.y - 2, height: usable.height + 3 },
      info: null,
      glyphs: glyph !== null,
    };
  }
}

export function wideTagParts(tag: Rect, needs: TagNeeds): TagParts {
  return rowTagParts(tag, needs) ?? narrowRowTagParts(tag, needs) ?? stackedTagParts(tag, needs);
}

/** A phone's row of three teammates: too narrow for a row's buttons beside its words, too low to stack them. */
const NARROW_ROW = { width: 96, from: 48, to: 90, portrait: 38 } as const;

/** Portrait at the left with the counts over it; name, hit points and Act under one another beside it. */
function narrowRowTagParts(tag: Rect, needs: TagNeeds): TagParts | null {
  if (tag.width < NARROW_ROW.width || tag.height < NARROW_ROW.from || tag.height >= NARROW_ROW.to) return null;
  const portrait: Rect = { x: tag.x + 2, y: tag.y + 2, width: NARROW_ROW.portrait, height: tag.height - 4 };
  const x = portrait.x + portrait.width + 4;
  const width = tag.x + tag.width - 3 - x;
  const name: Rect = { x, y: tag.y + 1, width, height: 16 };
  const hp: Rect = { x, y: tag.y + 18, width, height: 14 };
  const y = hp.y + hp.height + 2;
  const foot: Rect = { x, y, width, height: tag.y + tag.height - 2 - y };
  const half = Math.floor((width - 2) / 2);
  const act = needs.act ? (needs.usable ? { ...foot, x: x + half + 2, width: width - half - 2 } : foot) : null;
  const usable = needs.usable ? (needs.act ? { ...foot, width: half } : foot) : null;
  const buttons = act !== null || usable !== null;
  const on = marksOn(
    portrait,
    FORM,
    [needs.statuses ? 3 : 0, needs.rings > 0 ? 1.5 : 0],
    [needs.minions ? 1.5 : 0, buttons ? 1.5 : 0, buttons && needs.dealt ? 1.5 : 0, buttons ? 1.5 : 0],
    false,
  );
  const hitOf = (at: Rect): Rect => ({ ...at, y: at.y - 10, height: tag.y + tag.height - at.y + 10 });
  return {
    portrait,
    form: formOn(portrait),
    name,
    hp,
    hand: on.second[1] ?? null,
    turn: null,
    minions: on.second[0] ?? null,
    statuses: on.first[0] ?? null,
    thumb: null,
    rings: [],
    ringMark: on.first[1] ?? null,
    more: on.second[3] ?? null,
    turnOnHand: buttons,
    pile: null,
    dealt: on.second[2] ?? null,
    usable,
    view: null,
    act,
    actHit: act && hitOf(act),
    usableHit: usable && hitOf(usable),
    info: buttons ? null : foot,
    glyphs: false,
  };
}

/** Portrait at the left, words beside it, buttons at the right; null where the tag is not clearly wide enough. */
function rowTagParts(tag: Rect, needs: TagNeeds): TagParts | null {
  if (tag.width < ROW_MIN_WIDTH || tag.width < tag.height * 1.5) return null;
  const two = tag.width >= TWO_BUTTONS_FROM;
  // The first player token sits at the right of a seat row's top line.
  const token = needs.firstPlayer && tag.width > tag.height * 2 ? Math.min(34, Math.round(tag.height * 0.6)) + 8 : 0;
  const buttonWidth = 48;
  let right = tag.x + tag.width - PAD - token;
  const height = Math.floor((tag.height - PAD * 2 - 2) / 2);
  const stacked = (row: number): Rect => ({
    x: right - buttonWidth,
    y: tag.y + PAD + row * (height + 2),
    width: buttonWidth,
    height,
  });
  const wantView = needs.view && (two || !needs.act);
  const act = needs.act ? stacked(wantView ? 1 : 0) : null;
  const view = wantView ? stacked(0) : null;
  const buttons = act !== null || view !== null;
  if (buttons) right -= buttonWidth + PAD;
  const room = right - tag.x - PAD - 6 - ROW_TEXT_MIN;
  const side = Math.min(tag.height - PAD * 2, 72, room);
  if (side < ROW_PORTRAIT_MIN) return null;
  const portrait = { x: tag.x + PAD, y: tag.y + Math.round((tag.height - side) / 2), width: side, height: side };
  const left = portrait.x + side + 6;
  const glyph =
    buttons && needs.glyph && needs.glyph.height <= height && right - needs.glyph.width - 6 - left >= 120
      ? needs.glyph
      : null;
  if (glyph) right -= Math.ceil(glyph.width) + 6;
  const rings: Rect[] = [];
  const ownRings = right - left - needs.rings * 36 >= 100;
  for (let index = 0; index < needs.rings && ownRings; index++) {
    rings.push({ x: right - 32, y: tag.y + Math.round((tag.height - 32) / 2), width: 32, height: 32 });
    right -= 36;
  }
  const ringMark = needs.rings > 0 && !ownRings ? { ...portrait, height: Math.min(16, side - FORM) } : null;
  const textWidth = right - left;
  const usableWidth = needs.usable ? Math.min(90, Math.floor(textWidth / 2)) : 0;
  const usable = needs.usable ? { x: right - usableWidth, y: tag.y + 2, width: usableWidth, height: 18 } : null;
  const name = { x: left, y: tag.y + 2, width: textWidth - (usable ? usableWidth + 4 : 0), height: 18 };
  const hp = { x: left, y: tag.y + 22, width: Math.min(textWidth, 62), height: 17 };
  const rest = textWidth - hp.width - 4;
  const statuses =
    needs.statuses && rest >= 18 ? { x: hp.x + hp.width + 4, y: hp.y, width: Math.min(rest, 76), height: 17 } : null;
  const after = statuses ? statuses.x + statuses.width + 4 : hp.x + hp.width + 4;
  const minions =
    needs.minions && right - after >= 34 ? { x: after, y: hp.y, width: Math.min(84, right - after), height: 17 } : null;
  const info = { x: left, y: tag.y + 40, width: textWidth, height: tag.height - 42 };
  const actTop = view ? act?.y : tag.y;
  return {
    portrait,
    form: formOn(portrait),
    name,
    hp,
    hand: null,
    turn: null,
    minions,
    statuses,
    thumb: null,
    rings,
    ringMark,
    more: null,
    turnOnHand: false,
    pile: needs.dealt && !ringMark ? pileOn(portrait) : null,
    dealt: null,
    usable,
    view,
    act,
    actHit: act && { ...act, y: actTop!, height: tag.y + tag.height - actTop! },
    usableHit: usable && { ...usable, y: tag.y, height: 24 + Math.max(0, hp.y - tag.y - 22) },
    info,
    glyphs: glyph !== null,
  };
}

/** Marks from the left of `strip` at the widths asked for, squeezed alike where they do not all fit. */
function marksAlong(strip: Rect, wanted: readonly number[]): (Rect | null)[] {
  const total = wanted.reduce((sum, width) => sum + width, 0);
  return total > strip.width ? across(strip, wanted) : across({ ...strip, width: total }, wanted);
}

/** The least of a name that is still read. */
const NAME_KEEP = 54;
const clampTo = (low: number, value: number, high: number): number => Math.min(high, Math.max(low, value));

/** Under this a tile's picture has no room beside its words and buttons. */
const PICTURE_TILE = { width: 130, height: 66 };

/**
 * A stacked tile (`stackedTeamTags`): the picture fills it, with the name over the hit points across its foot, marks
 * along its top and the buttons down its right.
 */
export function pictureTagParts(tag: Rect, needs: TagNeeds): TagParts {
  if (tag.width < PICTURE_TILE.width || tag.height < PICTURE_TILE.height) return wideTagParts(tag, needs);
  const portrait: Rect = { x: tag.x + 2, y: tag.y + 2, width: tag.width - 4, height: tag.height - 4 };
  const foot = tag.y + tag.height - PAD;
  // The first player token lies at the right of a tile over twice as wide as tall, else in its top left corner.
  const wide = tag.width > tag.height * 2;
  const token = needs.firstPlayer ? Math.min(34, Math.round(tag.height * 0.6)) + 4 : 0;
  let right = tag.x + tag.width - PAD - (wide ? token : 0);
  const buttonWidth = 48;
  const buttonHeight = Math.min(30, Math.floor((tag.height - PAD * 2 - 2) / 2));
  const button = (row: number): Rect => ({
    x: right - buttonWidth,
    y: tag.y + PAD + row * (buttonHeight + 2),
    width: buttonWidth,
    height: buttonHeight,
  });
  const view = needs.view ? button(0) : null;
  const act = needs.act ? button(needs.view ? 1 : 0) : null;
  if (view || act) right -= buttonWidth + PAD;
  const left = tag.x + PAD + 2;
  const glyph = (view || act) && needs.glyph && right - needs.glyph.width - 6 - left >= 100 ? needs.glyph : null;
  if (glyph) right -= Math.ceil(glyph.width) + 6;
  const width = right - left;

  const info: Rect = { x: left, y: foot - 12, width, height: 12 };
  const hp: Rect = { x: left, y: info.y - 18, width, height: 16 };
  const name: Rect = { x: left, y: hp.y - 19, width, height: 18 };
  // The top line, and a second one where the tile is tall enough for it.
  const from = left + (wide ? 0 : Math.max(0, token - 2));
  const line = (y: number, height: number): Rect => ({ x: from, y, width: right - from, height });
  const top = line(tag.y + PAD, 13);
  const form: Rect = { ...top, width: Math.min(66, Math.floor(top.width * 0.55)) };
  const beside: Rect = { ...top, x: form.x + form.width + 3, width: top.width - form.width - 3 };
  const second = name.y - (top.y + 15) >= 20 ? line(top.y + 15, 18) : null;
  const [ringMark, topStatuses] = across(beside, [needs.rings > 0 ? 1 : 0, needs.statuses && !second ? 2 : 0]);
  // Beside the name in a tile with one line on top: as wide as leaves the name readable.
  const chip = clampTo(24, name.width - NAME_KEEP - 4, 60);
  const [usable, statuses, minions] = second
    ? marksAlong(second, [needs.usable ? 70 : 0, needs.statuses ? 50 : 0, needs.minions ? 80 : 0])
    : [needs.usable ? { ...name, x: name.x + name.width - chip, width: chip } : null, topStatuses, null];
  const actTop = act ? (view ? act.y : tag.y) : 0;
  return {
    portrait,
    form,
    name: usable && !second ? { ...name, width: name.width - chip - 4 } : name,
    hp,
    hand: null,
    turn: null,
    minions: minions ?? null,
    statuses: statuses ?? null,
    thumb: null,
    rings: [],
    ringMark: ringMark ?? null,
    more: null,
    turnOnHand: false,
    pile: null,
    dealt: null,
    usable: usable ?? null,
    view,
    act,
    actHit: act && { ...act, y: actTop, height: act.y + act.height + PAD - actTop },
    usableHit: usable ? { ...usable, y: usable.y - 3, height: usable.height + 6 } : null,
    info,
    glyphs: glyph !== null,
    shade: { x: portrait.x, y: name.y - 2, width: portrait.width, height: portrait.y + portrait.height - name.y + 2 },
  };
}

/** How far the first player token reaches into the tag that holds it, from its corner, both ways; else 0. */
function tokenReach(tag: Rect, needs: TagNeeds): number {
  if (!needs.firstPlayer) return 0;
  const size = boardTokenSize(tag);
  return Math.ceil(boardTokenSpot(tag, size).x + size / 2 - tag.x);
}

/** Whether every mark sharing one line of `width` by these weights is wide enough to read. */
function readable(width: number, weights: readonly number[]): boolean {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.every((weight) => weight <= 0 || Math.floor((width * weight) / total) - 1 >= MARK_LEAST);
}

/**
 * A stacked tag's marks. The first player token lies over the corner: they start beside it, or under it where what is
 * left beside is too narrow. On a narrow tag each takes a line of its own.
 */
function stackedMarks(
  tag: Rect,
  portrait: Rect,
  foot: number,
  needs: TagNeeds,
  first: readonly number[],
  second: readonly number[],
  spared: boolean,
): ReturnType<typeof marksOn> {
  const reach = tokenReach(tag, needs);
  // Where the marks would be too thin to read, the hand, dealt and "+N" are spared first: the info line says them, and
  // a tag tall enough for two buttons opens the hero on a press.
  const marksIn = (into: Rect): ReturnType<typeof marksOn> => {
    const two = into.height - foot >= 24 && second.some((weight) => weight > 0);
    const ok = two ? readable(into.width, second) : readable(into.width, [...first, ...second]);
    const kept = ok || !spared ? second : second.map(() => 0);
    return marksOn(into, foot, first, kept, needs.thumb);
  };
  const corner = Math.max(0, tag.x + reach - portrait.x);
  const beside = { ...portrait, x: portrait.x + corner, width: portrait.width - corner };
  const narrow = portrait.width < MARKS_NARROW;
  // Only the tag holding the token gives anything up to it.
  if (corner === 0 || beside.width >= MARKS_NARROW) return marksIn(beside);
  const down = Math.max(0, tag.y + reach - portrait.y);
  const under = { ...portrait, y: portrait.y + down, height: portrait.height - down };
  const room = under.height - foot;
  if (!narrow && room >= 12) return marksIn(under);
  const [statuses, ringMark, minions] = first;
  // The statuses' own line, then the ring mark and the minions sharing one, then what else the portrait holds.
  const rows = [[statuses!], [ringMark!, minions!], ...second.map((weight) => [weight])];
  const count = rows.slice(0, 2).filter((row) => row.some((weight) => weight > 0)).length;
  if (narrow && room >= Math.max(1, count) * MARK_LINE_LEAST) {
    const height = Math.min(12, Math.floor(room / Math.max(1, count)));
    let y = under.y;
    const placed = rows.map((row) => {
      if (!row.some((weight) => weight > 0) || y + height > under.y + room) return row.map(() => null);
      const line = across({ x: under.x, y, width: under.width + 1, height }, row);
      y += height;
      return line;
    });
    const [top, shared, ...rest] = placed;
    return { first: [...top!, ...shared!], second: rest.flat(), thumb: null };
  }
  // No room under the token either: beside it where each mark keeps 12 px, else across the whole portrait, where the
  // minions at the right stay clear of it.
  return marksIn(readable(beside.width, first) ? beside : portrait);
}

/** Portrait over the hit points and one button, for a tag too narrow or square for a row. Pressing the tag is View. */
function stackedTagParts(tag: Rect, needs: TagNeeds): TagParts {
  const x = tag.x + 2;
  const width = tag.width - 4;
  const tall = tag.height >= 80;
  const height = tall ? 26 : 18;
  // One button: Act, which nothing else offers. View is the tag itself, with a button only where there is height.
  // Under 44 px the button would read "VI…": the tag itself is View.
  const view = !needs.act && needs.view && tag.height >= 110 && tag.width >= 44;
  const button = needs.act || view;
  let bottom = tag.y + tag.height - 2;
  const foot = (size: number, at: Rect | null = null): Rect => {
    bottom -= size;
    const rect = at ?? { x, y: bottom, width, height: size };
    bottom -= 1;
    return rect;
  };
  let control: Rect | null = null;
  let usable: Rect | null = null;
  let hp: Rect | null = null;
  const half = Math.floor(width / 2);
  // The lines the marks take under the first player token: the statuses', and the ring mark's with the minions.
  const lines = (needs.statuses ? 1 : 0) + (needs.rings > 0 || needs.minions ? 1 : 0);
  const reach = tokenReach(tag, needs);
  if (button && needs.usable) {
    if (tag.height >= 110) {
      // Both buttons are a little lower where the token and the marks under it need the height.
      const cramped = needs.firstPlayer && lines > 0 && width < 72 && tag.height < 140;
      control = foot(cramped ? height - 4 : height);
      usable = foot(cramped ? 18 : 22);
    } else {
      const row = foot(height);
      control = { ...row, x: row.x + half + 1, width: width - half - 1 };
      usable = { ...row, width: half };
    }
  } else if ((button || needs.usable) && tag.width >= 80) {
    const row = foot(height);
    hp = { ...row, width: half };
    const beside = { ...row, x: row.x + half + 1, width: width - half - 1 };
    if (button) control = beside;
    else usable = beside;
  } else if (button) control = foot(height);
  else if (needs.usable) usable = foot(18);
  // Its own line holds the whole number. Where a taller one would leave a narrow tag no room for the name, it gives
  // some of that back (`ui`'s drawing shrinks the digits to fit it).
  const strip = tall ? STRIP_HP : STRIP_HP_LOW;
  const forName = bottom - tag.y - 3 - NAME_ON;
  hp ??= foot(width < 72 && forName >= 13 ? Math.min(strip, forName) : strip);
  const spare = (): number => bottom - tag.y - 2;
  // The info line too, where it would leave the marks under the token no lines of their own.
  const crowded =
    needs.firstPlayer &&
    lines > 0 &&
    width < MARKS_NARROW + reach - 2 &&
    spare() - 13 - (reach - 2) - FORM < lines * MARK_LINE_LEAST;
  const info = spare() - 13 >= 40 && !crowded ? foot(12) : null;
  let name = spare() - 15 >= 30 ? foot(14) : null;
  // Too short for the name to have a line or lie over the portrait: it shares the hit points' line.
  if (!name && spare() - FORM < 21 && hp.width >= 72) {
    name = { ...hp, width: Math.floor(hp.width / 2) };
    hp = { ...hp, x: name.x + name.width + 1, width: hp.width - name.width - 1 };
  }
  // Under the token a narrow tag without the height holds its marks or a stub of a name, and the marks say more.
  const underToken = spare() - (reach - 2) - FORM - (name ? 0 : 13);
  const narrow = width < MARKS_NARROW || (tag.height >= 110 && width < 72);
  const marked = needs.firstPlayer && lines > 0 && narrow && underToken < lines * MARK_LINE_LEAST;
  if (marked && name && name.y + name.height < hp.y) {
    bottom += name.height + 1;
    name = null;
  }
  const size = Math.min(width, 150);
  const portrait = { x: tag.x + Math.round((tag.width - size) / 2), y: tag.y + 2, width: size, height: spare() };
  const form = formOn(portrait);
  // With no line of its own, the name lies across the portrait, over the form strip.
  const nameOn = !name && !marked && portrait.height >= NAME_ON ? { ...form, y: form.y - 13, height: 13 } : null;
  const foot2 = FORM + (nameOn?.height ?? 0);

  // Over the portrait: statuses, rings and minions; then what has no line to go to, or has height to spare.
  const roomy = portrait.height - foot2 >= 24;
  const on = stackedMarks(
    tag,
    portrait,
    foot2,
    needs,
    [needs.statuses ? 3 : 0, needs.rings > 0 ? 1.5 : 0, needs.minions ? 1.5 : 0],
    [!info || roomy ? 2 : 0, needs.dealt && (!info || roomy) ? 2 : 0, info ? 0 : 1.5],
    info !== null || tag.height >= 110,
  );
  const [statuses, ringMark, minions] = on.first;
  const [hand, dealt, more] = on.second;
  const actTop = control && needs.act ? Math.max(tag.y, control.y - (usable && usable.y < control.y ? 0 : 8)) : 0;
  return {
    portrait,
    form,
    name: name ?? nameOn,
    hp,
    hand: hand ?? null,
    turn: null,
    minions: minions ?? null,
    statuses: statuses ?? null,
    thumb: on.thumb,
    rings: [],
    ringMark: ringMark ?? null,
    more: more ?? null,
    turnOnHand: !info && hand !== null,
    pile: null,
    dealt: dealt ?? null,
    usable,
    view: view ? control : null,
    act: needs.act ? control : null,
    actHit: needs.act && control ? { ...control, y: actTop, height: tag.y + tag.height - actTop } : null,
    usableHit: usable && {
      ...usable,
      y: usable.y - 10,
      height: usable.height + 10 + (control && control.y > usable.y ? 0 : 2),
    },
    info,
    glyphs: false,
  };
}

/**
 * Where what a press does to a teammate may be written on their row or stacked tag: clear of all it says, else in the
 * place of its last line of words, else of the name (the portrait says who it is). `nameWidth`: the name as drawn.
 */
export function seatTagRoom(tag: Rect, parts: TagParts, nameWidth: number, firstPlayer: boolean): TagRoom {
  const { name, hp, form, minions, statuses, view, act, usable, ringMark, thumb, dealt, hand, turn, more, info, pile } =
    parts;
  const size = boardTokenSize(tag);
  const token = boardTokenSpot(tag, size);
  const held = [
    ...[hp, form, minions, statuses, view, act, usable, ringMark, thumb, dealt, hand, turn, more, ...parts.rings],
    pile && (dealtPileParts(pile, "card")?.rect ?? null),
    firstPlayer ? { x: token.x - size / 2, y: token.y - size / 2, width: size, height: size } : null,
  ];
  const own = (at: Rect): Rect => ({ ...at, x: at.x - tag.x, y: at.y - tag.y });
  const shown = (boxes: readonly (Rect | null)[]): Rect[] => boxes.filter((at) => at !== null).map(own);
  const area = { x: 2, y: 2, width: tag.width - 4, height: tag.height - 4 };
  const plates = shown([info, name && { ...name, width: Math.min(name.width, nameWidth) }]);
  const line = name && own(name);
  return {
    area,
    avoid: shown(held),
    stats: [],
    ...(line ? { words: { line, plates, kept: true } } : {}),
    saysAll: true,
  };
}
