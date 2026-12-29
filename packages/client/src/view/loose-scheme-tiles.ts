/**
 * Loose schemes standing in one low row (`BoardLayout.schemesAcross` on loose cards): tiles side by side, main
 * scheme(s) first and wider, each showing the card's art with its name and threat bar along the foot. Pure geometry;
 * `scenes/board/loose/schemes.ts` draws it.
 */

import { t } from "../i18n/translate.js";
import { attachmentChipDamageTag, attachmentChipText, scenarioAreaTag, type SchemePanel } from "./board-model.js";
import { footStripLayout } from "./foot-strip-layout.js";
import type { Rect } from "./layout.js";
import { looseIconLines, looseMeterRect } from "./loose-schemes.js";
import { placeAcross } from "./scheme-row-layout.js";
import { schemeTokenStrips } from "./scheme-token-strips.js";
import { TALL_METER_GROWTH } from "./threat-meter-layout.js";

export const TILE_ROW_GAP = 14;
export const TILE_ROW_MAX_HEIGHT = 190;
export const SIDE_TILE_MIN_WIDTH = 220;
export const SIDE_TILE_MAX_WIDTH = 360;
export const MAIN_TILE_MAX_WIDTH = 460;
/** How many side tiles wide a main tile is. */
const MAIN_TILE_RATIO = 1.25;
/** The narrowest side tile that still reads as a picture with its name and count, and the gap between such tiles. */
export const PICTURE_TILE_MIN_WIDTH = 64;
const PICTURE_TILE_GAP = 8;

export interface SchemeTileRow {
  /** Main schemes first, with the scroll at 0. */
  readonly slots: readonly Rect[];
  /** Whether the slots run past the rect's right edge, so the row scrolls sideways. */
  readonly scrolls: boolean;
}

export function looseSchemeTiles(
  rect: Rect,
  input: { readonly mains: number; readonly sides: number; /** The Card size setting's factor. */ scale?: number },
): SchemeTileRow {
  const { mains, sides } = input;
  const k = Math.max(1, input.scale ?? 1);
  const count = mains + sides;
  const height = Math.min(rect.height, TILE_ROW_MAX_HEIGHT);
  const gaps = TILE_ROW_GAP * Math.max(0, count - 1);
  const share = Math.floor((rect.width - gaps) / (sides + mains * MAIN_TILE_RATIO));
  const side = Math.min(rect.width, Math.max(SIDE_TILE_MIN_WIDTH * k, Math.min(SIDE_TILE_MAX_WIDTH * k, share)));
  if (sides + mains > 1 && share < side) {
    // Every threat in view comes before a tile's lines, and before the Card size setting.
    const free = rect.width - PICTURE_TILE_GAP * (count - 1);
    const narrow = Math.floor(free / (sides + mains * MAIN_TILE_RATIO));
    if (narrow >= PICTURE_TILE_MIN_WIDTH) {
      const mainWidth = Math.floor(narrow * MAIN_TILE_RATIO);
      return placeAcross(rect, { mains, sides, mainWidth, sideWidth: narrow, gap: PICTURE_TILE_GAP, height });
    }
  }
  const main = Math.round(Math.min(rect.width, MAIN_TILE_MAX_WIDTH * k, side * MAIN_TILE_RATIO));
  return placeAcross(rect, {
    mains,
    sides,
    mainWidth: main,
    sideWidth: Math.round(side),
    gap: TILE_ROW_GAP,
    height,
  });
}

/** A part of a scan, as fractions of its width and height. */
export interface ArtWindow {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a scheme's picture is on its printed face. The printed template goes by card type: a main scheme stage (both
 * sides, the Core Set's second style too) has its art right of the text box, under the title; a side scheme, a player's
 * included, has it left of the text box, under the title banner and above the icons in the foot corner.
 */
export const MAIN_SCHEME_ART: ArtWindow = { x: 0.565, y: 0.18, width: 0.41, height: 0.74 };
export const SIDE_SCHEME_ART: ArtWindow = { x: 0.012, y: 0.18, width: 0.415, height: 0.62 };

/** How far down the art window a low tile's cut sits: faces are above the middle. */
export const TILE_ART_FOCUS = 0.3;

/** A scheme scan is printed sideways; anything else is not the template the windows above describe. */
export const isSidewaysScan = (width: number, height: number): boolean => width > height * 1.2;

/**
 * The part of a `source` scan's `window` that fills `rect` without stretching, and the scale it is drawn at. All in the
 * scan's own pixels.
 */
export function windowCrop(
  source: { readonly width: number; readonly height: number },
  window: ArtWindow,
  rect: Rect,
  focusY = TILE_ART_FOCUS,
): { readonly crop: Rect; readonly scale: number } {
  const whole = {
    x: window.x * source.width,
    y: window.y * source.height,
    width: window.width * source.width,
    height: window.height * source.height,
  };
  const scale = Math.max(rect.width / whole.width, rect.height / whole.height);
  const width = Math.min(whole.width, rect.width / scale);
  const height = Math.min(whole.height, rect.height / scale);
  const crop = {
    x: whole.x + (whole.width - width) / 2,
    y: whole.y + (whole.height - height) * focusY,
    width,
    height,
  };
  return { crop, scale };
}

/**
 * Where a tile's words go, `width` being what its picture leaves them: the name's middle line, the area for its lines
 * above the name, and `cover`, the whole tile above the threat bar, which pressable cards take when they need it.
 */
export function tileTextPlace(
  tile: Rect,
  width: number,
  tallMeter: boolean,
): { readonly nameY: number; readonly area: Rect; readonly cover: Rect } {
  const meter = looseMeterRect({ ...tile, width });
  // The "tall" Threat bar grows upward from `meter`.
  const barTop = meter.y - (tallMeter ? TALL_METER_GROWTH : 0);
  const nameY = barTop - (tallMeter ? 11 : 12);
  const area = { x: tile.x + 4, y: tile.y + 3, width: width - 8, height: nameY - 10 - tile.y - 3 };
  const cover = { x: tile.x + 4, y: tile.y + 3, width: tile.width - 8, height: barTop - 2 - tile.y - 3 };
  return { nameY, area, cover };
}

/** A line's place in the queue for room: the lower, the sooner it is given some. */
const RANK = { live: 0, ability: 1, urgent: 2, attached: 3, info: 4, note: 5, tucked: 6 } as const;

interface LineSpec {
  readonly rank: number;
  /** The width it would take with nothing to limit it. */
  readonly natural: number;
  readonly height: (width: number) => number;
  /** How many things the line stands for, as "+N more" counts them when it is left out. */
  readonly count: number;
}

export type SchemeTileLine = LineSpec &
  (
    | {
        readonly kind: "text";
        readonly text: string;
        readonly tone: "note" | "ability";
        /** The fuller wording, used only when every line then has a slot. */
        readonly full?: SchemeTileLine;
      }
    | { readonly kind: "tucked"; readonly text: string }
    | { readonly kind: "captive"; readonly id: SchemePanel["instanceId"] }
    | { readonly kind: "note"; readonly note: NonNullable<SchemePanel["areaNotes"]>[number] }
    | { readonly kind: "attachments"; readonly attachments: SchemePanel["attachments"] }
  );

/** About how wide `drawFootStrip` draws a line and its tag, with their margins. */
function stripSize(text: string, tag: string | null = null): Pick<LineSpec, "natural" | "height"> {
  const tagWidth = tag ? tag.length * 7.2 + 8 : 0;
  return {
    natural: Math.ceil(text.length * 7.2 + tagWidth) + 18,
    height: (width) => footStripLayout(text, width, tagWidth).height,
  };
}

/**
 * Everything a tile says about its scheme, in reading order. What its subtitle adds to the card (the stage, "+N per
 * round", a crisis, whose area it is) shares one strip with the icons, counters and acceleration tokens. Two or more
 * attachments share a strip, but one the player can press now (`live`) has its own.
 */
export function schemeTileLines(
  scheme: SchemePanel,
  input: {
    readonly ability: { readonly text: string; readonly usable: boolean } | null;
    readonly live: ReadonlySet<SchemePanel["instanceId"]>;
    /** Captive allies the scheme holds (loose cards), each with its words and tag. */
    readonly captives?: readonly {
      readonly id: SchemePanel["instanceId"];
      readonly text: string;
      readonly tag: string;
    }[];
  },
): readonly SchemeTileLine[] {
  const lines: SchemeTileLine[] = [];
  const text = (value: string, rank: number, tone: "note" | "ability" = "note"): void => {
    lines.push({ kind: "text", text: value, tone, rank, count: 1, ...stripSize(value) });
  };
  const [kind, ...rest] = scheme.subtitle.split(" · ");
  const facts = [
    ...rest,
    ...(scheme.areaLabel ? [scheme.areaLabel] : []),
    ...looseIconLines(scheme),
    ...schemeTokenStrips(scheme).map((strip) => strip.text),
  ];
  // "1B", or "Main scheme 1B" where the tile has room for everything that way (`placeTileLines`).
  const lead = scheme.isMain ? [scheme.stage ?? kind!] : kind === t("board.subtitle.sideScheme") ? [] : [kind!];
  const info = [...lead, ...facts].join(" · ");
  if (info) {
    text(info, RANK.info);
    if (scheme.isMain && scheme.stage) {
      const long = [kind!, ...facts].join(" · ");
      const short = lines.pop()! as SchemeTileLine & { kind: "text" };
      lines.push({ ...short, full: { ...short, text: long, ...stripSize(long) } });
    }
  }
  if (scheme.crisisNote) text(scheme.crisisNote, RANK.urgent);
  for (const note of scheme.areaNotes ?? [])
    lines.push({
      kind: "note",
      note,
      rank: note.urgent ? RANK.urgent : RANK.note,
      count: 1,
      ...stripSize(note.caption, scenarioAreaTag(note)),
    });
  for (const { id, text: words, tag } of input.captives ?? [])
    lines.push({ kind: "captive", id, rank: RANK.urgent, count: 1, ...stripSize(words, tag) });
  if (scheme.targetNote) text(scheme.targetNote, RANK.tucked);
  if (scheme.tuckedCount > 0 && scheme.tuckedLabel)
    lines.push({
      kind: "tucked",
      text: scheme.tuckedLabel,
      rank: RANK.tucked,
      count: 1,
      ...stripSize(scheme.tuckedLabel),
    });
  const attach = (attachments: SchemePanel["attachments"], rank: number): void => {
    const [only] = attachments;
    const size =
      attachments.length === 1
        ? stripSize(`▶ ${attachmentChipText(only!)}`, attachmentChipDamageTag(only!))
        : stripSize(t("attached.count", { count: attachments.length }));
    lines.push({ kind: "attachments", attachments, rank, count: attachments.length, ...size });
  };
  const isLive = (chip: SchemePanel["attachments"][number]): boolean => input.live.has(chip.instanceId);
  for (const chip of scheme.attachments.filter(isLive)) attach([chip], RANK.live);
  const others = scheme.attachments.filter((chip) => !isLive(chip));
  if (others.length > 0) attach(others, RANK.attached);
  if (input.ability) text(input.ability.text, RANK.ability, input.ability.usable ? "ability" : "note");
  return lines;
}

const LINE_GAP = 3;
/** The shortest strip, and the lowest a pressable cell goes where there is room for that. */
const STRIP_HEIGHT = 18;
/** No line is wrapped narrower than this: with less room it is counted instead. */
export const LINE_MIN_WIDTH = 90;

export interface PlacedTileLines {
  /** The lines as they are to be drawn. */
  readonly lines: readonly SchemeTileLine[];
  /** One for each line, in the same order; null for a line left out. */
  readonly slots: readonly (Rect | null)[];
  /** Where "+N more" goes, null when nothing is left out. */
  readonly more: Rect | null;
  /** How many things the lines left out stand for. */
  readonly hidden: number;
  /** The live cards have taken the tile: the slots are buttons over the picture and the name. */
  readonly grid: boolean;
}

interface Row {
  height: number;
  /** How far along the row is filled, a gap after each thing in it included. */
  used: number;
  readonly chips: { readonly index: number; readonly width: number; readonly height: number }[];
}

const hiddenCount = (lines: readonly SchemeTileLine[], slots: readonly (Rect | null)[]): number =>
  lines.reduce((sum, line, index) => sum + (slots[index] ? 0 : line.count), 0);

/**
 * The lines in rows from the top of `area`, each given room in rank order: after what a row already holds, else on a new
 * row. With `moreRow`, "+N more" holds the right end of that row, and what shares the row wraps narrower for it.
 */
function inRows(area: Rect, height: number, lines: readonly SchemeTileLine[], moreRow: number | null) {
  const moreWidth = Math.min(area.width, stripSize(t("scheme.more", { count: 9 })).natural);
  const rows: Row[] = [];
  const total = (): number => rows.reduce((sum, row) => sum + row.height + LINE_GAP, -LINE_GAP);
  const reserved = (at: number): number => (at === moreRow ? moreWidth + LINE_GAP : 0);
  const byRank = lines.map((_line, index) => index).sort((a, b) => lines[a]!.rank - lines[b]!.rank);
  for (const index of byRank) {
    const line = lines[index]!;
    const wanted = Math.min(area.width, line.natural);
    for (let at = 0; at <= rows.length; at++) {
      const row = rows[at] ?? { height: at === moreRow ? STRIP_HEIGHT : 0, used: 0, chips: [] };
      const width = Math.min(wanted, area.width - row.used - reserved(at));
      // Only the row "+N more" holds narrows a line, and never below what reads.
      if (width < (at === moreRow ? Math.min(wanted, LINE_MIN_WIDTH) : wanted)) continue;
      const tall = line.height(width);
      const grown = Math.max(row.height, tall);
      const after = at < rows.length ? total() - row.height + grown : (rows.length ? total() + LINE_GAP : 0) + grown;
      if (after > height) continue;
      row.height = grown;
      row.used += width + LINE_GAP;
      row.chips.push({ index, width, height: tall });
      if (at === rows.length) rows.push(row);
      break;
    }
  }
  // "+N more" on a row of its own, when its row never opened.
  if (moreRow === rows.length) {
    if ((rows.length ? total() + LINE_GAP : 0) + STRIP_HEIGHT > height) return null;
    rows.push({ height: STRIP_HEIGHT, used: 0, chips: [] });
  }
  if (moreRow !== null && moreRow >= rows.length) return null;
  const slots: (Rect | null)[] = lines.map(() => null);
  let more: Rect | null = null;
  let y = area.y;
  rows.forEach((row, at) => {
    let x = area.x;
    for (const chip of row.chips) {
      slots[chip.index] = { x, y, width: chip.width, height: chip.height };
      x += chip.width + LINE_GAP;
    }
    if (at === moreRow) more = { x, y, width: moreWidth, height: STRIP_HEIGHT };
    y += row.height + LINE_GAP;
  });
  return { slots, more: more as Rect | null };
}

/** The lines in `area`: all of them, or as the ranking best allows beside "+N more". */
function ranked(area: Rect, lines: readonly SchemeTileLine[]): Omit<PlacedTileLines, "grid"> {
  const height = Math.max(STRIP_HEIGHT, area.height);
  const all = inRows(area, height, lines, null)!;
  if (hiddenCount(lines, all.slots) === 0) return { lines, ...all, more: null, hidden: 0 };
  const byRank = lines.map((_line, index) => index).sort((a, b) => lines[a]!.rank - lines[b]!.rank);
  /** Better keeps the higher-ranked line: the first difference in rank order decides. */
  const better = (a: readonly (Rect | null)[], b: readonly (Rect | null)[]): boolean => {
    const at = byRank.find((index) => !a[index] !== !b[index]);
    return at !== undefined && a[at] !== null;
  };
  let best = inRows(area, height, lines, 0)!;
  for (let row = 1; row * (STRIP_HEIGHT + LINE_GAP) < height; row++) {
    const next = inRows(area, height, lines, row);
    if (next && better(next.slots, best.slots)) best = next;
  }
  const hidden = hiddenCount(lines, best.slots);
  // Narrowed for "+N more", a line can wrap and leave room for them all: then there is nothing to count.
  return { lines, ...best, more: hidden > 0 ? best.more : null, hidden };
}

const isLive = (line: SchemeTileLine): boolean => line.rank === RANK.live;

/** The live cards as an even grid of buttons over the whole of `cover`, "+N more" the last where anything else is left. */
function liveGrid(cover: Rect, lines: readonly SchemeTileLine[]): PlacedTileLines {
  const live = lines.map((_line, index) => index).filter((index) => isLive(lines[index]!));
  const hidden = lines.reduce((sum, line) => sum + (isLive(line) ? 0 : line.count), 0);
  const cells = live.length + (hidden > 0 ? 1 : 0);
  const fit = (length: number, least: number): number =>
    Math.max(1, Math.floor((length + LINE_GAP) / (least + LINE_GAP)));
  // As wide as reads, then as many more columns as keep every cell a strip high.
  const columns = Math.max(
    Math.ceil(cells / fit(cover.height, STRIP_HEIGHT)),
    Math.min(cells, fit(cover.width, LINE_MIN_WIDTH)),
  );
  const rows = Math.ceil(cells / columns);
  const width = Math.floor((cover.width - LINE_GAP * (columns - 1)) / columns);
  const height = Math.floor((cover.height - LINE_GAP * (rows - 1)) / rows);
  const cell = (at: number): Rect => ({
    x: cover.x + (at % columns) * (width + LINE_GAP),
    y: cover.y + Math.floor(at / columns) * (height + LINE_GAP),
    width,
    height,
  });
  const slots: (Rect | null)[] = lines.map(() => null);
  live.forEach((index, at) => (slots[index] = cell(at)));
  return { lines, slots, more: hidden > 0 ? cell(live.length) : null, hidden, grid: true };
}

/**
 * Where a tile's lines go. Room in `area` is handed out by rank, and what is left out is counted. A card the player can
 * press now is never counted: when the live ones do not all fit there, they take `cover` as a grid.
 */
export function placeTileLines(area: Rect, cover: Rect, lines: readonly SchemeTileLine[]): PlacedTileLines {
  const full = lines.map((line) => (line.kind === "text" && line.full ? line.full : line));
  const roomy = ranked(area, full);
  const placed = roomy.hidden === 0 ? roomy : ranked(area, lines);
  if (lines.some((line, index) => isLive(line) && !placed.slots[index])) return liveGrid(cover, lines);
  return { ...placed, grid: false };
}
