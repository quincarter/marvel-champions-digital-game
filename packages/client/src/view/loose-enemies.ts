/**
 * The villain's side of a table of loose cards, as pure geometry: the active villain's card, the other villains as small
 * tiles, the environments, and the room left for the minions, who lie there as a group (`view/villain-row.ts`).
 * `scenes/board/loose/enemies.ts` draws what this decides.
 */
import { MOST_SHOWN } from "./character-card.js";
import { endingAt } from "./ends-at.js";
import { ENVIRONMENT_MAX_WIDTH, ENVIRONMENT_MIN_WIDTH, environmentSlots } from "./environment-layout.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { minionsKeep, minionsWidth, type MinionsShown } from "./minions-lie.js";
import { blocksOfCards } from "./wide-table.js";

const GAP = 8;
/** A minion card shorter than this gives way to a tile, when a tile can be bigger. */
const MINION_CARD_MIN_HEIGHT = 130;
/** A minion's card beside the villain's: a step smaller, so the villain reads as the villain. */
const MINION_OF_VILLAIN = 0.82;
const TILE_SHAPE = { width: 170, height: 146 };
const TILE_LIMIT = 1.15;
const OTHER_SHAPE = { width: 150, height: 130 };
/** Under this a character panel drops its attachments, and under 60 its stats too (`drawCardShapedPanel`). */
const PANEL_MIN_HEIGHT = 80;
/** What a packed tile keeps over its panel for the name. */
const NAME_BAND = 18;
/** The narrowest a packed tile gets; a row that needs narrower ones runs past the end. */
const MINION_TILE_MIN_WIDTH = 92;
/** The one other villain of two: about a card's shape, so he stands beside the active one as his equal. */
const ONLY_OTHER_SHAPE = { width: 150, height: 210 };
/** The lowest another villain's tile gets while a second column holds the rest of them. */
const OTHER_LEAST = 100;

export interface LooseEnemiesInput {
  readonly rect: Rect;
  /** The active villain's own spot; null puts it at the left of `rect`. */
  readonly villain: Rect | null;
  readonly hasVillain: boolean;
  readonly otherVillains: number;
  readonly minions: number;
  readonly environments: number;
  /**
   * The same zones at the Standard card size, given at a larger one: the villain's card is drawn no smaller than it is in
   * them, and the environments are placed as minions of at least their size there would leave them. Other villains are
   * sized from the room at this size alone.
   */
  readonly standard?: { readonly rect: Rect; readonly villain: Rect | null };
  /** Height kept free at the top of `rect` for the "no villain" caption. */
  readonly captionRoom?: number;
  /** The mat is turned round (`schemesMirrored`): the other villains stay on the active villain's side of the minions. */
  readonly mirrored?: boolean;
  /** An ultrawide table (`isWideTable`): other villains and environments grow into the room the minions do not fill. */
  readonly wide?: boolean;
  /** How the minions are drawn, whose size there is kept. */
  readonly minionsShown?: MinionsShown;
}

/**
 * Whether the villain's cards lie against the right end of their row: where he is a side of the table and his piles stand
 * at that end, so that what is his lies by him.
 */
export const villainAtEnd = (
  { enemies, encounter }: { readonly enemies: Rect | null; readonly encounter: Rect | null },
  villainAside: boolean,
): boolean => villainAside && !!enemies && !!encounter && encounter.x >= enemies.x + enemies.width;

export interface LooseEnemiesLayout {
  /** The active villain's card, or null with no villain in play. */
  readonly villain: Rect | null;
  readonly others: readonly Rect[];
  readonly environments: readonly Rect[];
  /** The minions' room. */
  readonly minionArea: Rect;
}

const cardWidth = (height: number): number => Math.floor(height * CARD_ASPECT);
const cardHeight = (width: number): number => Math.floor(width / CARD_ASPECT);

/** `count` tiles in `area`, at the columns that keep the most of `shape`, never past `limit` times it. */
function tileGrid(area: Rect, count: number, shape: { width: number; height: number }, limit = 1.15): Rect[] {
  if (count <= 0) return [];
  let best = { columns: 1, width: 0, height: 0, score: -1 };
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const width = Math.min(shape.width * limit, (area.width - GAP * (columns - 1)) / columns);
    const height = Math.min(shape.height * limit, (area.height - GAP * (rows - 1)) / rows);
    const score = Math.min(width / shape.width, height / shape.height);
    if (score > best.score) best = { columns, width, height, score };
  }
  const { columns, width, height } = best;
  return Array.from({ length: count }, (_unused, index) => ({
    x: area.x + (index % columns) * (width + GAP),
    y: area.y + Math.floor(index / columns) * (Math.max(0, height) + GAP),
    width: Math.max(0, width),
    height: Math.max(0, height),
  }));
}

/** The villain's card, at the right of its own spot; else at the left of `area`, no wider than `limit`. */
function villainCard(area: Rect, own: boolean, limit: number, standard: Rect | null): Rect {
  const full = Math.min(cardWidth(area.height), area.width);
  const width = own ? full : Math.max(0, Math.min(full, Math.max(limit, standard?.width ?? 0)));
  const x = own ? area.x + area.width - width : area.x;
  return { x, y: area.y, width, height: Math.min(area.height, cardHeight(width)) };
}

/**
 * How cards or picture tiles of the minions would pack into a room. No minion is drawn from this: it only says whether
 * the environments beside them would squeeze them into one column (`looseEnemiesLayout`).
 */
interface Minions {
  readonly slots: readonly Rect[];
  readonly tiles: boolean;
}

const row = (area: Rect, count: number, width: number, height: number): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({
    x: area.x + index * (width + GAP),
    y: area.y,
    width,
    height,
  }));

/** The tallest a minion tile grows at `width`: a whole card's shape, a step under the villain where that is taller. */
const tileCap = (width: number, tallest: number, min: number): number =>
  Math.max(min, Math.min(cardHeight(width), tallest));

/** `count` slots from the top left of `room`, `columns` to a row. */
const grid = (room: Rect, count: number, columns: number, width: number, height: number): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({
    x: room.x + (index % columns) * (width + GAP),
    y: room.y + Math.floor(index / columns) * (height + GAP),
    width,
    height,
  }));

/** The most rows of `count` minion cards that draws them largest with every one in `room`, or null for no room. */
function cardGrid(room: Rect, count: number, tallest: number): Rect[] | null {
  let best: { columns: number; height: number } | null = null;
  for (let rows = 1; rows <= count; rows += 1) {
    const columns = Math.ceil(count / rows);
    const height = Math.floor(
      Math.min(
        (room.height - GAP * (rows - 1)) / rows,
        cardHeight((room.width - GAP * (columns - 1)) / columns),
        tallest,
      ),
    );
    if (height > (best?.height ?? 0)) best = { columns, height };
  }
  return best && grid(room, count, best.columns, cardWidth(best.height), best.height);
}

/** The grid that keeps the most of a tile's shape among those no tile of which is under `min`, or null for none. */
function readableGrid(
  room: Rect,
  count: number,
  tallest: number,
  min: { width: number; height: number },
): Rect[] | null {
  let best: { slots: Rect[]; score: number } | null = null;
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const width = Math.min(TILE_SHAPE.width * TILE_LIMIT, (room.width - GAP * (columns - 1)) / columns);
    const height = Math.min(tileCap(width, tallest, min.height), (room.height - GAP * (rows - 1)) / rows);
    if (width < min.width || height < min.height) continue;
    const score = Math.min(width / TILE_SHAPE.width, height / TILE_SHAPE.height);
    if (best && score <= best.score) continue;
    best = { slots: grid(room, count, columns, width, height), score };
  }
  return best?.slots ?? null;
}

/** Tiles at a readable size in as many rows as `room` holds, running off its right edge. */
function scrollingTiles(room: Rect, count: number, tallest: number, min: { width: number; height: number }): Rect[] {
  const rowsOf = (height: number): number => Math.floor((room.height + GAP) / (height + GAP));
  // Rows keep room for the name over the panel where the zone has it, unless that would leave only one.
  const named = rowsOf(Math.max(min.height, PANEL_MIN_HEIGHT + NAME_BAND));
  const rows = Math.max(1, Math.min(count, named > 1 ? named : rowsOf(min.height)));
  const width = Math.min(
    Math.max(min.width, Math.min(TILE_SHAPE.width, (room.width - GAP) / 2)),
    Math.max(room.width, 0),
  );
  const height = Math.max(0, Math.min(tileCap(width, tallest, min.height), (room.height - GAP * (rows - 1)) / rows));
  return grid(room, count, Math.ceil(count / rows), width, height);
}

/**
 * Cards, in as many rows as draws them largest, while they are a good size, else the bigger of tiles and small cards that
 * keep a whole panel, else tiles in rows that run off the end. Above standard Card size (`standard`, the packing at
 * Standard) nothing is smaller than it was there.
 */
function minionPacking(room: Rect, count: number, tallest: number, standard: Minions | null): Minions {
  const grown = cardGrid(room, count, tallest);
  const height = grown?.[0]!.height ?? 0;
  const size = standard?.slots[0];
  if (standard && size) {
    if (!standard.tiles) {
      if (grown && height >= size.height) return { slots: grown, tiles: false };
      return { slots: row(room, count, size.width, size.height), tiles: false };
    }
    if (grown && height >= MINION_CARD_MIN_HEIGHT && grown[0]!.width >= size.width)
      return { slots: grown, tiles: false };
    const min = { width: size.width, height: size.height };
    const slots = readableGrid(room, count, tallest, min) ?? scrollingTiles(room, count, tallest, min);
    return { slots, tiles: true };
  }
  if (grown && height >= MINION_CARD_MIN_HEIGHT) return { slots: grown, tiles: false };
  const min = { width: MINION_TILE_MIN_WIDTH, height: PANEL_MIN_HEIGHT };
  const tiles = readableGrid(room, count, tallest, min);
  const small = height >= PANEL_MIN_HEIGHT && grown![0]!.width >= MINION_TILE_MIN_WIDTH ? grown : null;
  if (tiles && (!small || tiles[0]!.width * tiles[0]!.height > small[0]!.width * height))
    return { slots: tiles, tiles: true };
  if (small) return { slots: small, tiles: false };
  return { slots: scrollingTiles(room, count, tallest, min), tiles: true };
}

interface BesideMinions extends Minions {
  readonly envSlots: Rect[];
  /** What the environments leave the minions. */
  readonly room: Rect;
  readonly scroll: boolean;
}

/** The environments' slots and the room they leave: at the right end beside the minions, or across the foot. */
function placeEnvironments(
  room: Rect,
  environments: number,
  minions: number,
  stack: boolean,
): { envSlots: Rect[]; room: Rect } {
  if (environments <= 0) return { envSlots: [], room };
  // One slot each, empty ones in a zone with no room.
  const slotsIn = (area: Rect, preferred?: number): Rect[] => {
    const slots = environmentSlots(area, environments, preferred);
    if (slots.length === environments) return slots;
    return Array.from({ length: environments }, () => ({ x: area.x, y: area.y, width: 0, height: 0 }));
  };
  const columns = Math.min(environments, minions > 0 ? 2 : environments);
  // Beside more than one minion the tiles keep to their narrowest, which the minions need more.
  const wanted =
    minions > 1
      ? ENVIRONMENT_MIN_WIDTH
      : Math.max(
          ENVIRONMENT_MIN_WIDTH,
          Math.min(ENVIRONMENT_MAX_WIDTH, cardWidth(room.height / Math.ceil(environments / columns))),
        );
  const rowWidth = columns * wanted + (columns - 1) * GAP;
  const share = minions > 0 ? Math.round(room.width * 0.45) : room.width;
  // Too narrow for both side by side: the environments take the foot.
  if (minions > 0 && (stack || share < ENVIRONMENT_MIN_WIDTH)) {
    const height = Math.min(Math.round(room.height * 0.42), environments * 80);
    return {
      envSlots: slotsIn({ ...room, y: room.y + room.height - height, height }),
      room: { ...room, height: Math.max(0, room.height - height - GAP) },
    };
  }
  const width = Math.min(share, rowWidth);
  // At the right end, unless nothing else is there to stand beside.
  const x = minions > 0 ? room.x + room.width - width : room.x;
  return {
    envSlots: slotsIn({ ...room, x, width }, cardHeight(Math.min(wanted, width))),
    room: minions > 0 ? { ...room, width: Math.max(0, room.width - width - GAP) } : room,
  };
}

/** Whether each of `is` is as wide as in `was`, and as large. */
export const noneSmaller = (is: readonly Rect[], was: readonly Rect[]): boolean =>
  is.every(({ width, height }, at) => {
    const before = was[at]!;
    return width >= before.width - 0.5 && width * height >= before.width * before.height * 0.995;
  });

/** The least width of the minions' part, for their heading. */
const MINIONS_LEAST = 220;

/**
 * The other villains and the environments as whole cards, as large as `room` holds in as many rows as draws them largest,
 * beside minions who lie as they do in `usual`. Null where that would draw one of them smaller or narrower than there.
 */
function grownInto(
  input: LooseEnemiesInput,
  room: Rect,
  tallest: number,
  usual: LooseEnemiesLayout,
): LooseEnemiesLayout | null {
  const { otherVillains, environments, minions } = input;
  if (otherVillains + environments === 0) return null;
  const { minionArea } = usual;
  const shown = input.minionsShown ?? {};
  const needed = minionsWidth(minionArea, room.height, minions, shown);
  const kept = minions > 0 ? Math.max(needed, Math.min(MINIONS_LEAST, minionArea.width)) : 0;
  // The last block has nothing after it to keep a gap from.
  const spare = { width: room.width - kept + (minions > 0 ? 0 : GAP), height: room.height };
  const { height, rows } = blocksOfCards(spare, [otherVillains, environments], tallest, CARD_ASPECT, GAP);
  const width = cardWidth(height);
  const shrinks = (was: Rect): boolean => was.width > width || was.width * was.height > width * height;
  if ([...usual.others, ...usual.environments].some(shrinks)) return null;
  const right = room.x + room.width;
  const toRight = input.mirrored === true && minions + environments > 0;
  const block = (count: number, x: number): Rect[] =>
    count === 0 ? [] : grid({ ...room, x }, count, Math.ceil(count / rows), width, height);
  const across = (count: number): number => Math.ceil(count / rows) * (width + GAP);
  const others = block(otherVillains, room.x);
  const x = toRight ? room.x : room.x + across(otherVillains);
  const left = Math.max(0, room.width - across(otherVillains));
  // The environments follow the minions, not at the far end of a row they do not fill.
  const most = minions === 0 || environments === 0 ? left : toRight ? left - across(environments) : kept;
  // More width may turn rows of cards into one row of smaller ones.
  const wides = minions === 0 ? [most] : [most, kept, needed];
  const taken = wides.find((at) => at <= most && minionsKeep({ ...room, width: at }, minionArea, minions, shown));
  if (taken === undefined) return null;
  const area = { ...room, x: toRight ? x + most - taken : x, width: taken };
  const tiles = block(environments, minions > 0 ? x + area.width + GAP : x);
  return {
    ...usual,
    others: toRight && others.length > 0 ? endingAt(others, right) : others,
    environments: toRight && minions > 0 && tiles.length > 0 ? endingAt(tiles, x + left) : tiles,
    minionArea: area,
  };
}

function arrange(input: LooseEnemiesInput): { readonly layout: LooseEnemiesLayout; readonly packed: Minions } {
  const { rect, otherVillains, minions, environments } = input;
  const { standard: atStandard, ...now } = input;
  const standard = atStandard ? arrange({ ...now, ...atStandard }) : null;
  const own = input.villain !== null;
  const crowd = minions + environments + otherVillains;
  const villain = input.hasVillain
    ? villainCard(
        input.villain ?? rect,
        own,
        own || crowd === 0 ? rect.width : Math.round(rect.width * 0.42),
        standard?.layout.villain ?? null,
      )
    : null;

  // What is left for everything else.
  const used = !own && villain ? villain.x + villain.width + GAP - rect.x : 0;
  const caption = input.captionRoom ?? 0;
  let room: Rect = {
    x: rect.x + used,
    y: rect.y + caption,
    width: Math.max(0, rect.width - used),
    height: Math.max(0, rect.height - caption),
  };

  const whole = room;
  let others: Rect[] = [];
  if (otherVillains > 0) {
    const alone = minions === 0 && environments === 0;
    const shape = otherVillains === 1 ? ONLY_OTHER_SHAPE : OTHER_SHAPE;
    const rows = Math.max(1, Math.floor((room.height + GAP) / (OTHER_LEAST + GAP)));
    const columns = Math.ceil(otherVillains / rows);
    const asked = columns * shape.width + GAP * (columns - 1);
    const width = alone ? room.width : Math.min(asked, Math.round(room.width * (columns === 1 ? 0.34 : 0.5)));
    others = tileGrid({ ...room, width }, otherVillains, shape, alone ? 1.4 : TILE_LIMIT);
    const left = Math.max(0, room.width - width - GAP);
    if (input.mirrored && !alone) {
      const dx = room.width - width;
      others = others.map((slot) => ({ ...slot, x: slot.x + dx }));
      room = { ...room, width: left };
    } else room = { ...room, x: room.x + width + GAP, width: left };
  }

  const tallest = villain ? Math.round(villain.height * MINION_OF_VILLAIN) : room.height;
  const laidOut = (stack: boolean): BesideMinions => {
    const placed = placeEnvironments(room, environments, minions, stack);
    const found =
      minions > 0
        ? minionPacking(placed.room, minions, tallest, standard?.packed ?? null)
        : { slots: [], tiles: false };
    const scroll = found.slots.some((slot) => slot.x + slot.width > placed.room.x + placed.room.width + 0.5);
    return { ...placed, ...found, scroll };
  };
  let chosen = laidOut(false);
  // Three or more minions squeezed into one column: the environments go to the foot if that shows every minion.
  if (environments > 0 && minions >= 3 && new Set(chosen.slots.map((slot) => slot.x)).size === 1) {
    const stacked = laidOut(true);
    if (!stacked.scroll) chosen = stacked;
  }
  const layout = { villain, others, environments: chosen.envSlots, minionArea: chosen.room };
  // None is larger than the active villain's own card, nor than that gets on a side of its own.
  const most = Math.min(tallest, villain ? tallest : MOST_SHOWN);
  return {
    layout: (input.wide && grownInto(input, whole, most, layout)) || layout,
    packed: { slots: chosen.slots, tiles: chosen.tiles },
  };
}

export const looseEnemiesLayout = (input: LooseEnemiesInput): LooseEnemiesLayout => arrange(input).layout;
