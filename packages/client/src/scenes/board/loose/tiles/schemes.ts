/**
 * The schemes of a table of picture tiles: the main scheme wide, and the side schemes as a group under it, or after it
 * in the same row (`across`). The scenario's own strip keeps its place at the foot, or at the row's end.
 */

import { tPlural } from "../../../../i18n/translate.js";
import type { BoardModel } from "../../../../view/board-model.js";
import { GROUP_GAP, headingBeside, SCHEME_ASPECT } from "../../../../view/card-group.js";
import { pileTilesBeside, sideSchemeLie, tileSchemeRows } from "../../../../view/beside-schemes.js";
import type { Rect } from "../../../../view/layout.js";
import { foldedChips, type StripItems } from "../../../../view/loose-strip-items.js";
import { schemesWithStrip } from "../../../../view/mission-schemes.js";
import { placeStrip, stripAtEnd, type StripPlace } from "../../../../view/scenario-strip.js";
import type { BoardDrawContext } from "../../context.js";
import { drawBesideGroups, drawCardGroup } from "../card-group.js";
import { roomBesideSchemes, takeBesideSchemes } from "../beside-schemes.js";
import { lightFocusedCaptive } from "../captive-tile.js";
import { schemeHolders, schemeItem } from "../group-items.js";
import { drawScenarioStrip, stripExtra } from "../scenario-strip.js";
import { paintSchemeTile, paintWholeScheme } from "../scheme-tile.js";

export function drawTileSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  options: { readonly across: boolean },
): void {
  drawSchemeArea(ctx, rect, model, options);
  lightFocusedCaptive(ctx, model);
}

function drawSchemeArea(
  ctx: BoardDrawContext,
  rect: Rect,
  table: BoardModel,
  { across }: { readonly across: boolean },
): void {
  const input = (strip: StripItems | undefined) => ({ across, chips: strip ? foldedChips(strip) : 0, shares: true });
  const { model, laid } = schemesWithStrip(
    table,
    stripExtra(ctx),
    (at, strip): StripPlace & { readonly sideRow?: Rect | null } => {
      const { rest, strip: end } = roomBesideSchemes(ctx, rect, at, input(strip));
      if (end) return { schemes: rest, strip: end, folded: true, beside: false };
      const chips = foldedChips(strip);
      if (across) return { ...stripAtEnd(rest, chips), folded: true, beside: false };
      const all = { left: rest.x, right: rest.x + rest.width, bottom: rest.y + rest.height };
      const inner = rest.x + rest.width / 2 <= ctx.scene.scale.gameSize.width / 2 ? "right" : "left";
      const place = placeStrip(rest, all, strip.entries, new Set(strip.headings.keys()), chips, inner);
      if (!place.folded) return place;
      const sides = ctx.opened?.group === "schemes" ? 0 : at.sideSchemes.length;
      const tiles = pileTilesBeside(rest, { mains: 1 + at.extraMainSchemes.length, sides, piles: chips });
      return tiles ? { ...place, ...tiles } : place;
    },
  );
  const { rest, sideRow } = takeBesideSchemes(ctx, rect, model, input(laid?.strip));
  // Where tiles beside a row leave the main scheme too narrow, the side schemes make room by stacking.
  const squeezed = across && rest.width < rect.width;
  drawTiles(ctx, laid?.place.schemes ?? rest, model, across, sideRow ?? laid?.place.sideRow, squeezed);
  if (laid) drawScenarioStrip(ctx, laid.place.strip, laid.strip, { folded: laid.place.folded });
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
  const layout = tileSchemeRows(rect, mains.length, asked, across, squeezed);
  const together = out ? undefined : layout.together;
  mains.forEach((scheme, index) => {
    const slot = (together ?? layout.mains).slots[index]!;
    drawBesideGroups(ctx, scheme.instanceId, {
      look: "tile",
      cut: true,
      rect: slot,
      draw: (at) => paintSchemeTile(at, slot, scheme),
    });
  });
  if (sides.length === 0) return;
  const holders = schemeHolders(sides);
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
      hasCard: (_at: BoardDrawContext, box: Rect) => box.width >= WHOLE_FROM,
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
    heading: { words, beside: !out && headingBeside(place) },
    sheet: () =>
      ctx.openPile(
        words,
        sides.map((scheme) => scheme.instanceId),
      ),
    lie: (at, front) =>
      sideSchemeLie(at, {
        count: sides.length,
        front,
        aspect: SCHEME_ASPECT,
        numbered: true,
        readable: OPEN_READ,
        opened: false,
      }),
  });
  // A question about something on one of these fans the schemes out, as one about a scheme does.
  ctx.stacks.lies(
    "schemes",
    holders.flatMap((each) => each.holds),
    true,
  );
}

/** Opened, they overlap rather than lie narrower than this. */
const OPEN_READ = 120;
const WHOLE_FROM = 110;
