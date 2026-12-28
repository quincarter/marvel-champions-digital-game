/**
 * The schemes as sideways cards in a row, each with its threat bar at its foot and its lines under it; small tiles when
 * full cards do not fit (`view/loose-schemes.ts`). Where the layout asks for one row (`schemesAcross`), tiles of the
 * cards' art (`view/loose-scheme-tiles.ts`). Everything a scheme row of `../schemes.ts` says is one line here.
 */

import type { InstanceId } from "@mc/engine";
import { drawArt } from "../../../art/card-art.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintCardPanel, strokeCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitWrapped, label } from "../../../ui/widgets.js";
import { type BoardModel, type SchemePanel, scenarioAreaTag } from "../../../view/board-model.js";
import { environmentAttachmentStrips } from "../../../view/environment-layout.js";
import { footStripLayout } from "../../../view/foot-strip-layout.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import { looseSchemeTiles } from "../../../view/loose-scheme-tiles.js";
import {
  LOOSE_OVERHANG,
  type LooseSchemeLook,
  type LooseSchemeRow,
  looseIconLines,
  looseMeterRect,
  looseSchemeLayout,
  looseStackLayout,
  schemesInnerSide,
  schemesMirrored,
} from "../../../view/loose-schemes.js";
import { SCHEME_ATTACHMENT_ROWS, schemeAttachmentStripsHeight } from "../../../view/scheme-attachment-layout.js";
import { schemeTokenStrips } from "../../../view/scheme-token-strips.js";
import { type SchemesExtent, placeStrip } from "../../../view/scenario-strip.js";
import { TALL_METER_GROWTH } from "../../../view/threat-meter-layout.js";
import { drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemeAttachments, drawSchemeStack, drawScrollingRows, drawStripAcross } from "../schemes.js";
import { edgeState, looseDim } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { drawTuckedRow } from "../tucked-row.js";
import { slidesAs } from "../slide-tag.js";
import { SCHEME_ASPECT, schemesPlaces } from "../../../view/card-group.js";
import { hostOfGroup } from "../../../view/stack-state.js";
import { drawCardGroup } from "./card-group.js";
import { paintScheme, SCHEME_READ, schemeItem } from "./group-items.js";
import { drawCardMarks } from "./marks.js";
import { drawScenarioStrip, foldedChips } from "./scenario-strip.js";
import { stripItems } from "../../../view/loose-strip-items.js";
import { INK_EDGE, captiveWords, drawCaptive, drawThreatBar, paintSchemeTile } from "./scheme-tile.js";

const LINE_GAP = 3;
/** The narrowest a side scheme is read at a glance on a table where they lie as a group. */
const SCHEME_CARD_READ = 130;
/** And once opened: narrower ones overlap in a fan instead, each larger. */
const SCHEME_OPEN_READ = 200;
/** A row of cards tucked under a full card: its header strip and the small backs. */
const TUCKED_ROW_HEIGHT = 60;

/** One line a scheme draws by its card: how tall it is, and drawing it, which returns what registers its taps. */
interface SchemeLine {
  readonly height: (width: number, look: LooseSchemeLook) => number;
  readonly draw: (rect: Rect, look: LooseSchemeLook) => (() => void) | void;
}

/** A tap on the scheme: the usual one, or the stack's front card's fan and swipe. */
type SchemeTap = { readonly onTap: () => void; readonly drag?: RowDrag };

/** A captive ally under the scheme that holds it. */
function captiveLine(ctx: BoardDrawContext, scheme: SchemePanel, id: InstanceId): SchemeLine {
  const { text, tag } = captiveWords(ctx, id);
  return {
    height: (width) => Math.max(24, footStripLayout(text, width, tag.length * 7.2 + 8).height),
    draw: (rect) => drawCaptive(ctx, rect, scheme, id),
  };
}

/** What `scheme` says beside its card, in the order a scheme row says it. */
function schemeLines(ctx: BoardDrawContext, scheme: SchemePanel, dim: number, tap?: SchemeTap): SchemeLine[] {
  const { scene } = ctx;
  const id = scheme.instanceId;
  const lines: SchemeLine[] = [];
  const drag = tap?.drag;
  // A line is part of the scheme, so it answers as the card does; `host` leaves the focus on the card.
  const onScheme = (rect: Rect) => (): void =>
    ctx.makeTapTarget(
      rect,
      id,
      tap?.onTap ?? (() => ctx.controller.onCharacterTap(id)),
      drag,
      undefined,
      undefined,
      "answer",
      id,
    );
  const strip = (text: string, tone: "note" | "threat" | "ability", tag: string | null = null): SchemeLine => ({
    // About how wide `drawFootStrip` draws the tag, plus its margins.
    height: (width) => footStripLayout(text, width, tag ? tag.length * 7.2 + 8 : 0).height,
    draw: (rect) => {
      drawFootStrip(scene, rect, text, tone, dim, tag);
      return onScheme(rect);
    },
  });
  // A plain "Side scheme" says nothing the card does not.
  const subtitle = scheme.areaLabel ? `${scheme.subtitle} · ${scheme.areaLabel}` : scheme.subtitle;
  if (subtitle !== t("board.subtitle.sideScheme")) lines.push(strip(subtitle, "note"));
  for (const note of scheme.areaNotes ?? []) {
    const line = strip(note.caption, note.urgent ? "threat" : "note", scenarioAreaTag(note));
    lines.push({
      height: line.height,
      draw: (rect, look) => {
        const scheme = line.draw(rect, look);
        if (note.instanceIds.length === 0) return scheme;
        const open = (): void => ctx.openScenarioArea(note.name);
        return () => addTapTarget(scene, rect, { onTap: open, onInspect: open });
      },
    });
  }
  for (const text of looseIconLines(scheme)) lines.push(strip(text, "note"));
  for (const token of schemeTokenStrips(scheme))
    lines.push(strip(token.text, token.kind === "acceleration" ? "threat" : "note"));
  if (scheme.tuckedCount > 0 && scheme.tuckedLabel) {
    const tuckedLabel = scheme.tuckedLabel;
    if (scheme.targetNote) lines.push(strip(scheme.targetNote, "note"));
    lines.push({
      height: (width, look) => (look === "card" ? TUCKED_ROW_HEIGHT : footStripLayout(tuckedLabel, width).height),
      draw: (rect) => {
        const row = drawTuckedRow(ctx, rect, scheme, dim, tuckedLabel);
        if (row.height > 0) return row.addTapTargets;
        drawFootStrip(scene, rect, tuckedLabel, "note", dim);
        const siblings = scheme.tucked.map((card) => card.instanceId);
        const first = siblings[0];
        return first ? () => ctx.makeTapTarget(rect, first, () => ctx.inspect(first, siblings)) : undefined;
      },
    });
  }
  if (scheme.attachments.length > 0) {
    const height = schemeAttachmentStripsHeight(scheme.attachments.length);
    lines.push({
      height: () => height,
      draw: (rect) => {
        const strips = environmentAttachmentStrips(rect, scheme.attachments.length, SCHEME_ATTACHMENT_ROWS);
        return drawSchemeAttachments(ctx, strips, scheme.attachments, dim, drag);
      },
    });
  }
  const usable = ctx.controller.abilityLine(id);
  const ability = usable ?? ctx.controller.formLockedAbilityLine(id);
  if (ability) {
    lines.push(strip(ability, usable ? "ability" : "note"));
  }
  for (const captive of ctx.tableMarks?.captives.get(id) ?? []) lines.push(captiveLine(ctx, scheme, captive));
  return lines;
}

const linesHeight = (lines: readonly SchemeLine[], width: number, look: LooseSchemeLook): number =>
  lines.reduce((total, line) => total + line.height(width, look) + LINE_GAP, lines.length > 0 ? -LINE_GAP : 0);

/** The picture of a scheme lying on the table: a whole card, or a tile cut from it with its name over the bar. */
function drawPicture(ctx: BoardDrawContext, item: LooseSchemeRow, scheme: SchemePanel, dim: number): void {
  const { scene } = ctx;
  const { card, look } = item;
  const under = scene.add.graphics();
  under.fillStyle(surface.ink.hex, 0.45 * dim);
  fillCardShape(under, { ...card, y: card.y + 4 });
  paintCardPanel(
    under,
    { x: card.x - 3, y: card.y - 3, width: card.width + 6, height: card.height + 6 },
    edgeState(ctx.controller.selection, scheme.instanceId),
  );
  // Ink out to the frame's own edge, or the paper of its panel shows as specks at the corners.
  fillCardShape(under.fillStyle(surface.ink.hex, dim), card, 2);
  fillCardShape(under.fillStyle(surface.parchment.hex, dim), card);
  const key = ctx.art.request(scene, scheme.art);
  const drawn =
    drawArt(scene, key, card, look === "card" ? { alpha: dim } : { alpha: dim, fit: "cover", focusY: 0.3 }) !== null;
  const edge = scene.add.graphics();
  strokeCardShape(edge.lineStyle(3, surface.ink.hex, dim), card);
  if (look === "card") {
    if (drawn) return;
    const name = scene.add
      .text(card.x + card.width / 2, card.y + card.height / 2 - 8, scheme.name, {
        ...textStyle(typeRole.rowTitle, surface.ink.hex, dim),
        align: "center",
      })
      .setOrigin(0.5);
    fitWrapped(name, card.width - 16, 3, typeRole.rowTitle.size);
    return;
  }
  const meter = looseMeterRect(item.rect);
  // The "tall" Threat bar grows upward from `meter`, so the name stands higher over it.
  const nameY = meter.y - (ctx.threatMeterStyle === "tall" ? TALL_METER_GROWTH + 10 : 11);
  const band: Rect = {
    x: card.x + 2,
    y: nameY - 9,
    width: card.width - 4,
    height: card.y + card.height - nameY + 7,
  };
  edge.fillStyle(surface.ink.hex, 0.82 * dim).fillRect(band.x, band.y, band.width, band.height);
  const name = label(scene, card.x + 8, nameY, scheme.name, typeRole.rowTitle, surface.paper.hex, dim).setOrigin(
    0,
    0.5,
  );
  fitWrapped(name, card.width - 16, 1, typeRole.rowTitle.size);
}

/** One scheme where `item` puts it, with its bar, its lines and its taps. */
function drawLooseScheme(ctx: BoardDrawContext, item: LooseSchemeRow, scheme: SchemePanel, tap?: SchemeTap): void {
  const id: InstanceId = scheme.instanceId;
  const from = ctx.scene.children?.list.length ?? 0;
  if (item.look !== "card") {
    paintSchemeTile(ctx, item.rect, scheme);
    return slidesAs(ctx.scene, from, id);
  }
  const dim = looseDim(ctx, id);
  ctx.frame.hitRects.set(id, item.rect);
  ctx.frame.hoverSizeRects.set(id, item.card);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: item.card.width });
  drawPicture(ctx, item, scheme, dim);
  const targets: (() => void)[] = [];
  let y = item.lines.y;
  for (const line of schemeLines(ctx, scheme, dim, tap)) {
    const height = line.height(item.lines.width, item.look);
    const register = line.draw({ x: item.lines.x, y, width: item.lines.width, height }, item.look);
    if (register) targets.push(register);
    y += height + LINE_GAP;
  }
  drawThreatBar(ctx, item.rect, scheme, dim);
  drawCardMarks(ctx, item.card, id);
  ctx.makeTapTarget(item.rect, id, tap?.onTap ?? (() => ctx.controller.onCharacterTap(id)), tap?.drag);
  for (const register of targets) register();
  slidesAs(ctx.scene, from, id);
}

/**
 * As a new pick opens that no scheme can take but a captive can, the stack brings his scheme to the front, so he is
 * answered where he lies. Left alone after, so the player can still turn the stack.
 */
function bringCaptorForward(ctx: BoardDrawContext, all: readonly SchemePanel[]): void {
  const { selection } = ctx.controller;
  if (selection.kind !== "targeting") return;
  const { targets } = selection.action;
  if (ctx.schemeScroll.stackTargets === targets.map(String).join(",")) return;
  if (all.some((scheme) => targets.includes(scheme.instanceId))) return;
  const captor = all.find((scheme) =>
    (ctx.tableMarks?.captives.get(scheme.instanceId) ?? []).some((id) => targets.includes(id)),
  );
  if (captor) ctx.schemeScroll.stackFront = captor.instanceId;
}

/** Stack schemes: the fanned stack of the usual table, its front card a loose one. */
function drawLooseStack(ctx: BoardDrawContext, rect: Rect, all: readonly SchemePanel[]): boolean {
  // Built once: each build asks the controller what is legal, and the layout measures at many widths.
  const built = all.map((scheme) => schemeLines(ctx, scheme, 1));
  const lines = (width: number): number => Math.max(...built.map((each) => linesHeight(each, width, "card")));
  const stack = looseStackLayout(rect, all.length, lines, ctx.standardZones.threat?.height);
  if (!stack) return false;
  bringCaptorForward(ctx, all);
  // The header's words are ink, so they get paper of their own on the table's ground.
  const { header } = stack;
  const plate = ctx.scene.add.graphics();
  plate.fillStyle(surface.card.hex, 1).fillRect(header.x - 4, header.y, header.width + 8, header.height);
  const drawn = drawSchemeStack(ctx, rect, all, {
    layout: () => stack,
    draw: (stackCtx, front, scheme, _shape, tap) => {
      const card: Rect = { ...front, height: front.height - LOOSE_OVERHANG };
      const under: Rect = { x: front.x, y: front.y + front.height + 4, width: front.width, height: 0 };
      const item: LooseSchemeRow = {
        index: 0,
        kind: scheme.isMain ? "main" : "side",
        pinned: true,
        scrollIndex: -1,
        look: "card",
        rect: front,
        card,
        lines: under,
      };
      drawLooseScheme(stackCtx, item, scheme, tap);
      return front.y + front.height;
    },
  });
  if (!drawn) plate.destroy();
  return drawn;
}

/** The schemes in one row of tiles, scrolling sideways past what fits, as the usual table's row does. */
function drawLooseSchemeRow(ctx: BoardDrawContext, rect: Rect, all: readonly SchemePanel[], mains: number): void {
  const { slots } = looseSchemeTiles(rect, { mains, sides: all.length - mains, scale: ctx.cardScale });
  drawStripAcross(ctx, rect, all, slots, (rowCtx, at, index) => paintSchemeTile(rowCtx, at, all[index]!, INK_EDGE), {
    x: rect.x - 4,
    y: rect.y - 4,
    width: rect.width + 8,
    height: rect.height + 9,
  });
}

/** Whether the side schemes lie as a group that fans out: once they and the main scheme cannot all lie as whole cards. */
function groupsSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): boolean {
  if (!ctx.cardGroups || model.sideSchemes.length === 0) return false;
  // One row of tiles stays that, only lower, while every side scheme has a tile that reads.
  if (across) return ctx.stacks.opened === "schemes" || !tilesRead(ctx, rect, model);
  if (ctx.schemeStack && !villainsOut(ctx)) return false;
  if (villainsOut(ctx)) return true;
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  const lines = all.map((scheme) => schemeLines(ctx, scheme, 1));
  const list = looseSchemeLayout(rect, {
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
    linesHeight: (index, width, look) => linesHeight(lines[index]!, width, look),
    large: ctx.largeSchemes,
    standardHeight: ctx.standardZones.threat?.height ?? rect.height,
    mirrored: schemesMirrored(ctx.standardZones),
  });
  return list.viewport !== null || list.rows.some((row) => row.look !== "card");
}

/** The narrowest side scheme tile of one row whose name and threat still read. */
const TILE_READ = 96;

function tilesRead(ctx: BoardDrawContext, rect: Rect, model: BoardModel): boolean {
  const mains = 1 + model.extraMainSchemes.length;
  const row = looseSchemeTiles(rect, { mains, sides: model.sideSchemes.length, scale: ctx.cardScale });
  return !row.scrolls && row.slots.at(-1)!.width >= TILE_READ;
}

/** A group of the villain's mat is out, so its other cards are small. */
const villainsOut = (ctx: BoardDrawContext): boolean => {
  const { opened } = ctx.stacks;
  return opened === "schemes" || opened === "enemies" || opened === "attached" || hostOfGroup(opened) !== null;
};

/** The main scheme, and the side schemes as a group under it or beside it. */
function drawGroupedSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): void {
  const mains = [model.mainScheme, ...model.extraMainSchemes];
  const sides = model.sideSchemes;
  const sidesOpen = ctx.stacks.opened === "schemes" && ctx.cardGroups?.schemesStay !== true;
  bringHolderForward(ctx, sides);
  const places = schemesPlaces(rect, {
    mains: mains.length,
    sides: sides.length,
    sidesOpen,
    small: villainsOut(ctx) && !sidesOpen,
    // A low row has no height for the side schemes under the main one.
    low: across && !sidesOpen,
  });
  mains.forEach((scheme, index) => {
    const from = ctx.scene.children?.list.length ?? 0;
    const at = places.mains[index]!;
    paintScheme(ctx, at, at, scheme);
    slidesAs(ctx.scene, from, scheme.instanceId);
  });
  if (!places.sides) return;
  const words = tPlural("board.group.sideSchemes", sides.length);
  drawCardGroup(ctx, sides.map(schemeItem), {
    group: "schemes",
    area: places.sides,
    aspect: SCHEME_ASPECT,
    numbered: true,
    readable: sidesOpen ? SCHEME_OPEN_READ : SCHEME_CARD_READ,
    readsFrom: SCHEME_READ,
    heading: { words },
    stays: ctx.cardGroups?.schemesStay === true,
    sheet: () =>
      ctx.openPile(
        words,
        sides.map((scheme) => scheme.instanceId),
      ),
  });
  // A question about one of these fans the schemes out, as one about a scheme does.
  ctx.stacks.lies(
    "schemes",
    sides.flatMap((scheme) => heldOn(ctx, scheme)),
    true,
  );
}

/** What lies on a scheme and is pressed there: its attachments and the captives it holds. */
const heldOn = (ctx: BoardDrawContext, scheme: SchemePanel): readonly InstanceId[] => [
  ...scheme.attachments.map((chip) => chip.instanceId),
  ...(ctx.tableMarks?.captives.get(scheme.instanceId) ?? []),
];

/** As a pick opens that no side scheme takes but something on one does, that scheme comes to the front of its group. */
function bringHolderForward(ctx: BoardDrawContext, sides: readonly SchemePanel[]): void {
  const { selection } = ctx.controller;
  if (selection.kind !== "targeting") return;
  const { targets } = selection.action;
  if (sides.some((scheme) => targets.includes(scheme.instanceId))) return;
  const holder = sides.find((scheme) => heldOn(ctx, scheme).some((id) => targets.includes(id)));
  if (holder) ctx.stacks.answersAt("schemes", holder.instanceId, targets.map(String).join(","));
}

/** How far the schemes' own drawing reaches in `rect`: what they leave is the scenario strip's to take. */
function schemesExtent(ctx: BoardDrawContext, rect: Rect, model: BoardModel, across: boolean): SchemesExtent {
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  const mains = 1 + model.extraMainSchemes.length;
  const full = { left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height };
  const extent = (rects: readonly Rect[]): SchemesExtent => ({
    left: Math.min(...rects.map((each) => each.x)),
    right: Math.max(...rects.map((each) => each.x + each.width)),
    bottom: Math.max(...rects.map((each) => each.y + each.height)),
  });
  if (across) return extent(looseSchemeTiles(rect, { mains, sides: all.length - mains, scale: ctx.cardScale }).slots);
  if (ctx.schemeStack && all.length > 1) return full;
  const lines = all.map((scheme) => schemeLines(ctx, scheme, 1));
  const list = looseSchemeLayout(rect, {
    mains,
    sides: model.sideSchemes.length,
    linesHeight: (index, width, look) => linesHeight(lines[index]!, width, look),
    large: ctx.largeSchemes,
    standardHeight: ctx.standardZones.threat?.height ?? rect.height,
    mirrored: schemesMirrored(ctx.standardZones),
  });
  if (list.viewport) return full;
  return extent(list.rows.flatMap((row) => (row.lines.height > 0 ? [row.rect, row.lines] : [row.rect])));
}

export function drawLooseSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  options: { readonly across?: boolean } = {},
): void {
  const strip = stripItems(model, {
    evidence: ctx.tableMarks?.evidence ?? null,
    referenceCards: ctx.referenceCards ?? [],
  });
  if (strip.items.length === 0) return drawSchemesIn(ctx, rect, model, options);
  const grouped = groupsSchemes(ctx, rect, model, options.across === true);
  const used = grouped
    ? { left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height }
    : schemesExtent(ctx, rect, model, options.across === true);
  const headed = new Set(strip.headings.keys());
  const inner = schemesInnerSide(ctx.standardZones, rect, ctx.scene.scale.gameSize.width);
  const place = placeStrip(rect, used, strip.entries, headed, foldedChips(strip), inner);
  drawSchemesIn(ctx, place.schemes, model, options);
  drawScenarioStrip(ctx, place.strip, strip, place.folded);
}

function drawSchemesIn(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  options: { readonly across?: boolean },
): void {
  const across = options.across === true;
  if (groupsSchemes(ctx, rect, model, across)) return drawGroupedSchemes(ctx, rect, model, across);
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  // Stack schemes is ignored here: a row already shows every scheme, and has no height for a deck.
  if (options.across) {
    drawLooseSchemeRow(ctx, rect, all, 1 + model.extraMainSchemes.length);
    return;
  }
  if (ctx.schemeStack && all.length > 1 && drawLooseStack(ctx, rect, all)) return;
  const lines = all.map((scheme) => schemeLines(ctx, scheme, 1));
  const list = looseSchemeLayout(rect, {
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
    linesHeight: (index, width, look) => linesHeight(lines[index]!, width, look),
    // A stack that gave way to a prompt lists every scheme large, as on the usual table.
    large: ctx.largeSchemes || ctx.schemeStack,
    standardHeight: ctx.standardZones.threat?.height ?? rect.height,
    mirrored: schemesMirrored(ctx.standardZones),
  });
  const items = new Map(list.rows.map((item) => [all[item.index]!.instanceId, item]));
  for (const item of list.rows) if (item.pinned) drawLooseScheme(ctx, item, all[item.index]!);
  if (!list.viewport) return;
  drawScrollingRows(ctx, list, list.viewport, all, null, {
    draw: (rowCtx, _rect, scheme) => {
      drawLooseScheme(rowCtx, items.get(scheme.instanceId)!, scheme);
      return 0;
    },
    hint: { fade: surface.ink.hex, chevron: surface.paper.hex },
  });
}
