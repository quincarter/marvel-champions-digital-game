/**
 * The villain's side of a table of loose cards, as pure geometry: the active villain's card with room beside it for its
 * attachments' edges, the other villains as small tiles, minions as cards or (when cards would be too small) tiles, and
 * the environments. `scenes/board/loose/enemies.ts` draws what this decides.
 */
import { edgeStepFor } from "./attachment-edges.js";
import { ENVIRONMENT_MAX_WIDTH, ENVIRONMENT_MIN_WIDTH, environmentSlots } from "./environment-layout.js";
import { CARD_ASPECT, type Rect } from "./layout.js";

const GAP = 8;
/** A minion card shorter than this gives way to a tile, when a tile can be bigger. */
export const MINION_CARD_MIN_HEIGHT = 130;
/** A minion's card beside the villain's: a step smaller, so the villain reads as the villain. */
const MINION_OF_VILLAIN = 0.82;
/** The most attachments the villain's card makes room for before their edges tighten. */
const ROOMY_EDGES = 3;
/** How much of its full width the villain's card gives up to make that room. */
const VILLAIN_SHRINK_FLOOR = 0.82;
const TILE_SHAPE = { width: 170, height: 146 };
const TILE_LIMIT = 1.15;
const OTHER_SHAPE = { width: 150, height: 130 };
/** Under this a character panel drops its attachments, and under 60 its stats too (`drawCardShapedPanel`). */
export const PANEL_MIN_HEIGHT = 80;
/** The name over a minion tile, whose cropped picture loses the card's own. */
export const NAME_BAND = 18;
/** The narrowest tile worth reading; a row that needs narrower ones scrolls instead. */
export const MINION_TILE_MIN_WIDTH = 92;
/** Another villain drawn as a card, not a tile: below this it loses strips and tags. */
export const OTHER_CARD = { width: 100, height: 140 };

/** The line over the cards attached to a villain who has a side of his own. */
const ATTACHED_CAPTION = 16;
/** What is seen of a card under the next one, at the least. */
const ATTACHED_STEP = 26;
/** An attached card is no smaller than this while the zone has the room, whatever else lies there. */
const ATTACHED_MIN_WIDTH = 76;
/** The tallest one gets over the others in a column. */
const ATTACHED_COLUMN_MAX = 200;
/** The share of a row, or of a column's height, that the attached cards ask for, most first. */
const ROW_SHARES = [0.42, 0.34, 0.26];
const COLUMN_SHARES = [0.36, 0.3, 0.24];
const HEIGHT_SHARES = [0.88, 0.76, 0.64, 0.52];

export interface AttachedBlock {
  readonly caption: Rect;
  /** One per attachment, in order: apart where there is room, else each over the one before. */
  readonly cards: readonly Rect[];
  /** What is left for everyone else. */
  readonly rest: Rect;
}

export interface LooseEnemiesInput {
  readonly rect: Rect;
  /** The active villain's own spot; null puts it at the left of `rect`. */
  readonly villain: Rect | null;
  readonly hasVillain: boolean;
  readonly otherVillains: number;
  readonly minions: number;
  readonly environments: number;
  /** Attachments on the active villain. */
  readonly attachments: number;
  /** The headroom the minions' chips ("vs Spider-Man") need over their row. */
  readonly chipRoom: number;
  /**
   * The same zones at the Standard card size, given at a larger one: no card here is drawn smaller than it is in them,
   * and what no longer fits scrolls. Other villains are sized from the room at this size alone.
   */
  readonly standard?: { readonly rect: Rect; readonly villain: Rect | null };
  /** An other villain has something a tile cannot press, so they are all asked to be cards. */
  readonly otherCards?: boolean;
  /** Height kept free at the top of `rect` for the "no villain" caption. */
  readonly captionRoom?: number;
  /** The mat is turned round (`schemesMirrored`): the other villains stay on the active villain's side of the minions. */
  readonly mirrored?: boolean;
}

export interface LooseEnemiesLayout {
  /** The active villain's card and the room its attachments' edges take, or null with no villain in play. */
  readonly villain: { readonly card: Rect; readonly edgeRoom: Rect } | null;
  readonly others: readonly Rect[];
  readonly environments: readonly Rect[];
  /** The minions' room, chip headroom included. */
  readonly minionArea: Rect;
  /** One per minion, in order; past `minionArea`'s right edge when the row scrolls. */
  readonly minions: readonly Rect[];
  readonly tiles: boolean;
  /** The name band's height at the top of each minion tile: 0 where the panel under it needs the room. */
  readonly band: number;
  readonly scroll: boolean;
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

/**
 * The villain's card and its edges' room. `limit` is the widest the two together may be, when they share `area`.
 * Above standard Card size (`standard`) the card is never narrower than it was, nor the room beside it smaller where
 * the card can grow into new width, so it folds no more edges than at Standard.
 */
function villainCard(
  area: Rect,
  attachments: number,
  own: boolean,
  limit: number,
  standard: { card: Rect; edgeRoom: Rect } | null,
): { card: Rect; edgeRoom: Rect } {
  const full = Math.min(cardWidth(area.height), area.width);
  // The edges ask for what they took at Standard, so the card grows into whatever they leave.
  const edges = Math.min(attachments, ROOMY_EDGES) * edgeStepFor(standard ? standard.card.height : area.height);
  const wanted = standard ? Math.min(edges, standard.edgeRoom.width) : edges;
  const floor = standard ? standard.card.width : own ? Math.round(full * VILLAIN_SHRINK_FLOOR) : 0;
  const width = own
    ? Math.min(full, Math.max(area.width - wanted, floor))
    : Math.max(0, Math.min(full, Math.max(limit - wanted, floor)));
  const x = own ? area.x + area.width - width : area.x + Math.min(wanted, Math.max(0, limit - width));
  return {
    card: { x, y: area.y, width, height: Math.min(area.height, cardHeight(width)) },
    edgeRoom: { x: area.x, y: area.y, width: x - area.x, height: area.height },
  };
}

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

/** `count` slots from the top of `room`, `columns` to a row, each row under the headroom its chips hang in. */
const chipGrid = (
  room: Rect,
  count: number,
  chipRoom: number,
  columns: number,
  width: number,
  height: number,
): Rect[] =>
  Array.from({ length: count }, (_unused, index) => ({
    x: room.x + (index % columns) * (width + GAP),
    y: room.y + chipRoom + Math.floor(index / columns) * (height + chipRoom + GAP),
    width,
    height,
  }));

/** The most rows of `count` minion cards that draws them largest with every one in `room`, or null for no room. */
function cardGrid(room: Rect, count: number, chipRoom: number, tallest: number): Rect[] | null {
  let best: { columns: number; height: number } | null = null;
  for (let rows = 1; rows <= count; rows += 1) {
    const columns = Math.ceil(count / rows);
    const height = Math.floor(
      Math.min(
        (room.height - GAP * (rows - 1)) / rows - chipRoom,
        cardHeight((room.width - GAP * (columns - 1)) / columns),
        tallest,
      ),
    );
    if (height > (best?.height ?? 0)) best = { columns, height };
  }
  return best && chipGrid(room, count, chipRoom, best.columns, cardWidth(best.height), best.height);
}

/** The grid that keeps the most of a tile's shape among those no tile of which is under `min`, or null for none. */
function readableGrid(
  room: Rect,
  count: number,
  chipRoom: number,
  tallest: number,
  min: { width: number; height: number },
): Rect[] | null {
  let best: { slots: Rect[]; score: number } | null = null;
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const width = Math.min(TILE_SHAPE.width * TILE_LIMIT, (room.width - GAP * (columns - 1)) / columns);
    // Each row hangs its chips in the headroom over it.
    const height = Math.min(tileCap(width, tallest, min.height), (room.height - GAP * (rows - 1)) / rows - chipRoom);
    if (width < min.width || height < min.height) continue;
    const score = Math.min(width / TILE_SHAPE.width, height / TILE_SHAPE.height);
    if (best && score <= best.score) continue;
    best = { slots: chipGrid(room, count, chipRoom, columns, width, height), score };
  }
  return best?.slots ?? null;
}

/** Tiles at a readable size in as many rows as `room` holds, running off its right edge. */
function scrollingTiles(
  room: Rect,
  count: number,
  chipRoom: number,
  tallest: number,
  min: { width: number; height: number },
): Rect[] {
  const rowsOf = (height: number): number => Math.floor((room.height + GAP) / (height + chipRoom + GAP));
  // Rows keep room for the name over the panel where the zone has it, unless that would leave only one.
  const named = rowsOf(Math.max(min.height, PANEL_MIN_HEIGHT + NAME_BAND));
  const rows = Math.max(1, Math.min(count, named > 1 ? named : rowsOf(min.height)));
  const width = Math.min(
    Math.max(min.width, Math.min(TILE_SHAPE.width, (room.width - GAP) / 2)),
    Math.max(room.width, 0),
  );
  const height = Math.max(
    0,
    Math.min(tileCap(width, tallest, min.height), (room.height - GAP * (rows - 1)) / rows - chipRoom),
  );
  return chipGrid(room, count, chipRoom, Math.ceil(count / rows), width, height);
}

/**
 * The minions: cards, in as many rows as draws them largest, while they are a good size, else the bigger of tiles and
 * small cards that keep a whole panel, else tiles in rows that scroll. Above standard Card size (`standard`, how they
 * lie at Standard) nothing is smaller than it was there, and what no longer fits scrolls.
 */
function minionSlotsFor(
  room: Rect,
  count: number,
  chipRoom: number,
  tallest: number,
  standard: Minions | null,
): Minions {
  const grown = cardGrid(room, count, chipRoom, tallest);
  const height = grown?.[0]!.height ?? 0;
  const size = standard?.slots[0];
  if (standard && size) {
    if (!standard.tiles) {
      if (grown && height >= size.height) return { slots: grown, tiles: false };
      const area: Rect = { ...room, y: room.y + chipRoom };
      return { slots: row(area, count, size.width, size.height), tiles: false };
    }
    if (grown && height >= MINION_CARD_MIN_HEIGHT && grown[0]!.width >= size.width)
      return { slots: grown, tiles: false };
    const min = { width: size.width, height: size.height };
    const slots =
      readableGrid(room, count, chipRoom, tallest, min) ?? scrollingTiles(room, count, chipRoom, tallest, min);
    return { slots, tiles: true };
  }
  if (grown && height >= MINION_CARD_MIN_HEIGHT) return { slots: grown, tiles: false };
  const min = { width: MINION_TILE_MIN_WIDTH, height: PANEL_MIN_HEIGHT };
  const grid = readableGrid(room, count, chipRoom, tallest, min);
  const small = height >= PANEL_MIN_HEIGHT && grown![0]!.width >= MINION_TILE_MIN_WIDTH ? grown : null;
  if (grid && (!small || grid[0]!.width * grid[0]!.height > small[0]!.width * height))
    return { slots: grid, tiles: true };
  if (small) return { slots: small, tiles: false };
  return { slots: scrollingTiles(room, count, chipRoom, tallest, min), tiles: true };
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

export function looseEnemiesLayout(input: LooseEnemiesInput): LooseEnemiesLayout {
  const { rect, otherVillains, minions, environments, chipRoom } = input;
  const { standard: atStandard, ...now } = input;
  const standard = atStandard ? looseEnemiesLayout({ ...now, ...atStandard }) : null;
  const own = input.villain !== null;
  const crowd = minions + environments + otherVillains;
  const villain = input.hasVillain
    ? villainCard(
        input.villain ?? rect,
        input.attachments,
        own,
        own || crowd === 0 ? rect.width : Math.round(rect.width * 0.42),
        standard?.villain ?? null,
      )
    : null;

  // What is left for everything else.
  const used = !own && villain ? villain.card.x + villain.card.width + GAP - rect.x : 0;
  const caption = input.captionRoom ?? 0;
  let room: Rect = {
    x: rect.x + used,
    y: rect.y + caption,
    width: Math.max(0, rect.width - used),
    height: Math.max(0, rect.height - caption),
  };

  let others: Rect[] = [];
  if (otherVillains > 0) {
    const alone = minions === 0 && environments === 0;
    // As cards: as many rows as hold one, and the columns that takes, while that leaves the rest its room.
    const rows = Math.max(1, Math.floor((room.height + GAP) / (OTHER_CARD.height + GAP)));
    const columns = Math.ceil(otherVillains / rows);
    const cardsWidth = columns * OTHER_CARD.width + GAP * (columns - 1);
    const asCards =
      input.otherCards === true && room.height >= OTHER_CARD.height && cardsWidth <= room.width * (alone ? 1 : 0.6);
    const width = alone
      ? room.width
      : asCards
        ? cardsWidth
        : Math.min(OTHER_SHAPE.width, Math.round(room.width * 0.34));
    others = asCards
      ? Array.from({ length: otherVillains }, (_unused, index) => ({
          x: room.x + (index % columns) * (OTHER_CARD.width + GAP),
          y: room.y + Math.floor(index / columns) * (OTHER_CARD.height + GAP),
          ...OTHER_CARD,
        }))
      : tileGrid({ ...room, width }, otherVillains, OTHER_SHAPE, alone ? 1.4 : TILE_LIMIT);
    const left = Math.max(0, room.width - width - GAP);
    if (input.mirrored && !alone) {
      const dx = room.width - width;
      others = others.map((slot) => ({ ...slot, x: slot.x + dx }));
      room = { ...room, width: left };
    } else room = { ...room, x: room.x + width + GAP, width: left };
  }

  const tallest = villain ? Math.round(villain.card.height * MINION_OF_VILLAIN) : room.height;
  const laidOut = (stack: boolean): BesideMinions => {
    const placed = placeEnvironments(room, environments, minions, stack);
    const found =
      minions > 0
        ? minionSlotsFor(
            placed.room,
            minions,
            chipRoom,
            tallest,
            standard && { slots: standard.minions, tiles: standard.tiles },
          )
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
  const { envSlots, slots, tiles, scroll } = chosen;
  room = chosen.room;
  const band = tiles && (slots[0]?.height ?? 0) - NAME_BAND >= PANEL_MIN_HEIGHT ? NAME_BAND : 0;
  return { villain, others, environments: envSlots, minionArea: room, minions: slots, tiles, band, scroll };
}

/** The attached cards in `room` at the head of `rect`: beside the rest, or over it. */
function blockIn(rect: Rect, count: number, across: boolean, room: { width: number; height: number }): AttachedBlock {
  const width = Math.max(20, Math.min(cardWidth(room.height), room.width - ATTACHED_STEP * (count - 1)));
  const height = cardHeight(width);
  const step = count > 1 ? Math.min(width + GAP, (room.width - width) / (count - 1)) : 0;
  const taken = width + step * (count - 1);
  const top = rect.y + ATTACHED_CAPTION;
  return {
    caption: { x: rect.x, y: rect.y, width: across ? taken : rect.width, height: ATTACHED_CAPTION },
    cards: Array.from({ length: count }, (_unused, index) => ({ x: rect.x + step * index, y: top, width, height })),
    rest: across
      ? { ...rect, x: rect.x + taken + GAP * 2, width: Math.max(0, rect.width - taken - GAP * 2) }
      : { ...rect, y: top + height + GAP, height: Math.max(0, rect.height - ATTACHED_CAPTION - height - GAP) },
  };
}

/** How well the minions lie: whole cards, tiles, or a row that hides some of them. */
const standing = ({ scroll, tiles }: LooseEnemiesLayout): number => (scroll ? 0 : tiles ? 1 : 2);

/** Every way the attached cards may lie at the head of `rect`, always in the same order. */
function arrangements(rect: Rect, count: number): readonly AttachedBlock[] {
  const tall = rect.height - ATTACHED_CAPTION;
  const beside = ROW_SHARES.flatMap((share) =>
    HEIGHT_SHARES.map((part) => blockIn(rect, count, true, { width: rect.width * share, height: tall * part })),
  );
  const over = COLUMN_SHARES.map((share) =>
    blockIn(rect, count, false, {
      width: rect.width,
      height: Math.min(ATTACHED_COLUMN_MAX, rect.height * share - ATTACHED_CAPTION),
    }),
  );
  return [...beside, ...over];
}

/**
 * What is attached to a villain drawn as a side of the table, as cards at the head of `others.rect`. They lap
 * each other and shrink before they cost the minions their cards or their place in view, but not past what can be read,
 * and are otherwise about the minions' own size. With nothing else there they may take all of it. `drawnIn`: the row as
 * it is this moment, on its way to `others.rect`, which alone decides how the cards lie.
 */
export function attachedBlock(
  count: number,
  others: Omit<LooseEnemiesInput, "attachments" | "villain" | "hasVillain">,
  drawnIn?: Rect,
): AttachedBlock | null {
  if (count <= 0) return null;
  const { rect } = others;
  if (others.minions + others.environments + others.otherVillains === 0) {
    const at = drawnIn ?? rect;
    const height = (at.height - ATTACHED_CAPTION) * HEIGHT_SHARES[0]!;
    const row = blockIn(at, count, true, { width: at.width, height });
    return { ...row, caption: { ...row.caption, width: at.width } };
  }
  const laid = (at: Rect): LooseEnemiesLayout =>
    looseEnemiesLayout({ ...others, rect: at, villain: null, hasVillain: false, attachments: 0 });
  const choices = arrangements(rect, count);
  const widthOf = (block: AttachedBlock): number => block.cards[0]!.width;
  // Of those that can be read and leave the minions best off, the one whose smaller card, attached or minion, is
  // largest; with none that can be read, the largest.
  const worth = choices.map((block) => {
    if (widthOf(block) < ATTACHED_MIN_WIDTH) return widthOf(block) - 1000;
    const layout = laid(block.rest);
    return (
      standing(layout) * 10_000 + Math.min(widthOf(block), layout.minions[0]?.width ?? Infinity) + widthOf(block) / 1000
    );
  });
  const best = worth.indexOf(Math.max(...worth));
  return (drawnIn ? arrangements(drawnIn, count) : choices)[best]!;
}
