/**
 * The schemes of a table of picture tiles: the main scheme wide, and the side schemes as a group under it, or after it
 * in the same row (`across`). The scenario's own strip keeps its place at the foot, or at the row's end.
 */

import { tPlural } from "../../../../i18n/translate.js";
import type { BoardModel } from "../../../../view/board-model.js";
import {
  broadStack,
  GROUP_GAP,
  layGroup,
  lieOfRects,
  SCHEME_ASPECT,
  type GroupLie,
  type GroupShape,
} from "../../../../view/card-group.js";
import type { Rect } from "../../../../view/layout.js";
import { foldedChips, stripItems } from "../../../../view/loose-strip-items.js";
import { placeStrip, stripAtEnd } from "../../../../view/scenario-strip.js";
import { schemeTiles } from "../../../../view/tile-rows.js";
import type { BoardDrawContext } from "../../context.js";
import { drawBesideGroups, drawCardGroup } from "../card-group.js";
import { takeBesideSchemes } from "../beside-schemes.js";
import { schemeHolders, schemeItem } from "../group-items.js";
import { drawScenarioStrip } from "../scenario-strip.js";
import { paintSchemeTile, paintWholeScheme } from "../scheme-tile.js";
import { HEADING } from "../stacks.js";

export function drawTileSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  { across }: { readonly across: boolean },
): void {
  const strip = stripItems(model, {
    evidence: ctx.tableMarks?.evidence ?? null,
    referenceCards: ctx.referenceCards ?? [],
  });
  const chips = strip.items.length > 0 ? foldedChips(strip) : 0;
  const room = takeBesideSchemes(ctx, rect, model, { across, chips, shares: true });
  // Where tiles beside a row leave the main scheme too narrow, the side schemes make room by stacking.
  const squeezed = across && room.rest.width < rect.width;
  if (room.strip) {
    drawTiles(ctx, room.rest, model, across, room.sideRow, squeezed);
    return drawScenarioStrip(ctx, room.strip, strip, true);
  }
  if (room.sideRow) return drawTiles(ctx, room.rest, model, across, room.sideRow);
  rect = room.rest;
  if (squeezed && chips === 0) return drawTiles(ctx, rect, model, across, null, true);
  if (across && chips > 0) {
    const place = stripAtEnd(rect, chips);
    drawTiles(ctx, place.schemes, model, across);
    return drawScenarioStrip(ctx, place.strip, strip, true);
  }
  if (strip.items.length === 0) return drawTiles(ctx, rect, model, across);
  const all = { left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height };
  const inner = rect.x + rect.width / 2 <= ctx.scene.scale.gameSize.width / 2 ? "right" : "left";
  const place = placeStrip(rect, all, strip.entries, new Set(strip.headings.keys()), foldedChips(strip), inner);
  drawTiles(ctx, place.schemes, model, across);
  drawScenarioStrip(ctx, place.strip, strip, place.folded);
}

/**
 * The side schemes as a group (`../card-group.ts`) beside or under the main scheme: a stack once they do not all stand
 * side by side, fanned in the table's opened row while it is out.
 */
function drawTiles(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  across: boolean,
  /** Where the side schemes go instead, beside the wide tiles under the main scheme. */
  sideRow: Rect | null = null,
  squeezed = false,
): void {
  const mains = [model.mainScheme, ...model.extraMainSchemes];
  const sides = model.sideSchemes;
  const out = ctx.opened?.group === "schemes" ? ctx.opened.rect : null;
  const asked = out || sideRow ? 0 : sides.length;
  const wide = schemeTiles(rect, mains.length, asked, across);
  const narrow = squeezed && asked > 1 && wide.mains.slots[0]!.width < MAIN_LEAST;
  const layout = narrow ? schemeTiles(rect, mains.length, 1, across) : wide;
  const together = out ? undefined : layout.together;
  mains.forEach((scheme, index) => {
    const slot = (together ?? layout.mains).slots[index]!;
    drawBesideGroups(ctx, scheme.instanceId, {
      look: "tile",
      rect: slot,
      draw: (at) => paintSchemeTile(at, slot, scheme),
    });
  });
  if (sides.length === 0) return;
  const holders = schemeHolders(ctx, sides);
  ctx.stacks.holderAnswers("schemes", holders);
  let area = sideRow ?? layout.sideArea;
  if (together && !sideRow) {
    const after = together.slots[mains.length - 1]!;
    const x = after.x + after.width + GROUP_GAP;
    area = { x, y: rect.y, width: rect.x + rect.width - x, height: rect.height };
  }
  const place = out ?? area;
  const words = tPlural("board.group.sideSchemes", sides.length);
  // Fanned out, each is its printed card wherever one is wide enough to be told apart.
  const items = sides.map((scheme) => {
    const item = schemeItem(scheme);
    if (!out) return item;
    return {
      ...item,
      whole: (at: BoardDrawContext, box: Rect, shown: Rect) =>
        box.width >= WHOLE_FROM ? paintWholeScheme(at, box, scheme, shown) : item.tile(at, box, shown),
    };
  });
  drawCardGroup(ctx, items, {
    group: "schemes",
    area: place,
    aspect: SCHEME_ASPECT,
    numbered: true,
    readable: OPEN_READ,
    broad: true,
    inSight: true,
    // Too low for a heading over the cards: it is read upward beside them.
    heading: { words, beside: !out && place.height < HEADING + LOWEST_TILE },
    sheet: () =>
      ctx.openPile(
        words,
        sides.map((scheme) => scheme.instanceId),
      ),
    lie: (at, front) => sideLie(at, sides.length, front),
  });
  // A question about something on one of these fans the schemes out, as one about a scheme does.
  ctx.stacks.lies(
    "schemes",
    holders.flatMap((each) => each.holds),
    true,
  );
}

/** Side by side while each tile is wide enough, else a stack; small tiles where not even that has room. */
function sideLie(area: Rect, count: number, front: number): GroupLie {
  const shape: GroupShape = { count, front, aspect: SCHEME_ASPECT, numbered: true, readable: OPEN_READ, opened: false };
  const width = Math.floor((area.width - GROUP_GAP * (count - 1)) / count);
  if (width >= SIDE_LEAST || count === 1) {
    const each = Math.floor(Math.min(width, area.height * SIDE_WIDEST));
    const slots = Array.from({ length: count }, (_unused, at) => ({
      ...area,
      x: area.x + at * (each + GROUP_GAP),
      width: each,
    }));
    return lieOfRects({ whole: false, slots });
  }
  return broadStack(area, shape) ?? layGroup(area, shape);
}

/** A main scheme's name and threat read from this width. */
const MAIN_LEAST = 96;
/** A scheme's tile side by side from this width, and how wide one grows for its height. */
const SIDE_LEAST = 72;
const SIDE_WIDEST = 2.6;
/** Opened, they overlap rather than lie narrower than this. */
const OPEN_READ = 120;
const LOWEST_TILE = 40;
const WHOLE_FROM = 110;
