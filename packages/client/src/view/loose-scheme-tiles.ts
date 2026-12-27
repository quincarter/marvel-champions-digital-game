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
 * above the name, and how much further down that area may reach (over the name) for a card that must stay pressable.
 */
export function tileTextPlace(
  tile: Rect,
  width: number,
  tallMeter: boolean,
): { readonly nameY: number; readonly area: Rect; readonly reach: number } {
  const meter = looseMeterRect({ ...tile, width });
  // The "tall" Threat bar grows upward from `meter`, so the name stands higher over it.
  const nameY = meter.y - (tallMeter ? TALL_METER_GROWTH + 11 : 12);
  const area = { x: tile.x + 4, y: tile.y + 3, width: width - 8, height: nameY - 10 - tile.y - 3 };
  return { nameY, area, reach: meter.y - (area.y + area.height) };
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
    | { readonly kind: "text"; readonly text: string; readonly tone: "note" | "ability" }
    | { readonly kind: "tucked"; readonly text: string }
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
  // "Main scheme 1B" in full while there is little else to say, "1B" once there is more.
  const main = facts.length > 1 ? (scheme.stage ?? kind!) : kind!;
  const lead = scheme.isMain ? [main] : kind === t("board.subtitle.sideScheme") ? [] : [kind!];
  const info = [...lead, ...facts].join(" · ");
  if (info) text(info, RANK.info);
  for (const note of scheme.areaNotes ?? [])
    lines.push({
      kind: "note",
      note,
      rank: note.urgent ? RANK.urgent : RANK.note,
      count: 1,
      ...stripSize(note.caption, scenarioAreaTag(note)),
    });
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
/** The shortest strip, which "+N more" is. */
const STRIP_HEIGHT = 18;

export interface PlacedTileLines {
  /** One for each line, in the same order; null for a line left out. */
  readonly slots: readonly (Rect | null)[];
  /** Where "+N more" goes, null when every line has a slot. */
  readonly more: Rect | null;
  /** How many things the lines left out stand for. */
  readonly hidden: number;
}

interface Chip {
  readonly index: number;
  readonly width: number;
  readonly height: number;
  /** Its height wrapped narrower, for the room left at the end of a row. */
  readonly heightAt: (width: number) => number;
}

/** Narrower than this a line is not wrapped into the end of a row. */
const SQUEEZED_MIN_WIDTH = 110;

/** `chips` in the order given, side by side in rows from the top of `area`; a chip with no room has no rect. */
function flow(area: Rect, height: number, chips: readonly Chip[]): Map<number, Rect> {
  const rows: { height: number; used: number; readonly chips: Chip[] }[] = [];
  const total = (): number => rows.reduce((sum, row) => sum + row.height + LINE_GAP, -LINE_GAP);
  for (const chip of chips) {
    const row = rows.find(
      (each) =>
        each.used + LINE_GAP + chip.width <= area.width && total() + Math.max(0, chip.height - each.height) <= height,
    );
    if (row) {
      row.chips.push(chip);
      row.used += LINE_GAP + chip.width;
      row.height = Math.max(row.height, chip.height);
    } else if ((rows.length === 0 ? 0 : total() + LINE_GAP) + chip.height <= height) {
      rows.push({ height: chip.height, used: chip.width, chips: [chip] });
    } else {
      for (const each of rows) {
        const width = area.width - each.used - LINE_GAP;
        if (width < SQUEEZED_MIN_WIDTH) continue;
        const wrapped = chip.heightAt(width);
        if (total() + Math.max(0, wrapped - each.height) > height) continue;
        each.chips.push({ ...chip, width, height: wrapped });
        each.used = area.width;
        each.height = Math.max(each.height, wrapped);
        break;
      }
    }
  }
  const placed = new Map<number, Rect>();
  let y = area.y;
  for (const row of rows) {
    let x = area.x;
    for (const chip of row.chips) {
      placed.set(chip.index, { x, y, width: chip.width, height: chip.height });
      x += chip.width + LINE_GAP;
    }
    y += row.height + LINE_GAP;
  }
  return placed;
}

/**
 * Where a tile's lines go in `area`. Room is handed out by rank; what is left out is counted, and "+N more" is given
 * its own room first. A live card's line may run `reach` further down, over the name, rather than be left out.
 */
export function placeTileLines(area: Rect, lines: readonly SchemeTileLine[], reach = 0): PlacedTileLines {
  const usual = Math.max(STRIP_HEIGHT, area.height);
  const chip = (line: SchemeTileLine, index: number, widest: number): Chip => {
    const width = Math.min(widest, line.natural);
    return { index, width, height: line.height(width), heightAt: line.height };
  };
  const fill = (height: number, first: readonly Chip[]): Map<number, Rect> => {
    // Beside "+N more" a long line wraps narrower, so the two can share a row.
    const widest = first.reduce((width, each) => width - each.width - LINE_GAP, area.width);
    const chips = lines.map((line, index) => chip(line, index, widest));
    const byRank = [...chips].sort((a, b) => lines[a.index]!.rank - lines[b.index]!.rank);
    const ranked = flow(area, height, [...first, ...byRank]);
    // Read in the lines' own order, when that order holds everything the ranking made room for.
    const inOrder = flow(area, height, [...chips.filter((each) => ranked.has(each.index)), ...first]);
    return inOrder.size === ranked.size ? inOrder : ranked;
  };
  const MORE = lines.length;
  const arrange = (height: number): Map<number, Rect> => {
    const all = fill(height, []);
    if (all.size === lines.length) return all;
    const more = { index: MORE, width: Math.min(area.width, stripSize(t("scheme.more", { count: 9 })).natural) };
    return fill(height, [{ ...more, height: STRIP_HEIGHT, heightAt: () => STRIP_HEIGHT }]);
  };
  let placed = arrange(usual);
  if (lines.some((line, index) => line.rank === RANK.live && !placed.has(index))) placed = arrange(usual + reach);
  return {
    slots: lines.map((_line, index) => placed.get(index) ?? null),
    more: placed.get(MORE) ?? null,
    hidden: lines.reduce((sum, line, index) => sum + (placed.has(index) ? 0 : line.count), 0),
  };
}
