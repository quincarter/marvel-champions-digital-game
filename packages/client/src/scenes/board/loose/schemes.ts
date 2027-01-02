/**
 * The schemes as sideways cards in a row, each with its threat bar at its foot and its lines under it; small tiles when
 * full cards do not fit (`view/loose-schemes.ts`). Where the layout asks for one row (`schemesAcross`), tiles of the
 * cards' art (`view/loose-scheme-tiles.ts`). Everything a scheme row of `../schemes.ts` says is one line here.
 */

import type { InstanceId } from "@mc/engine";
import { SCHEME_CARD_READ, SCHEME_OPEN_READ } from "../../../view/villain-row.js";
import { drawArt } from "../../../art/card-art.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintLooseCard } from "../../../ui/card-frame.js";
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
  type LooseSchemeInput,
  type LooseSchemeLook,
  type LooseSchemeRow,
  extentOf,
  looseIconLines,
  looseMeterRect,
  looseSchemeLayout,
  looseSchemesExtent,
  looseStackLayout,
  schemesInnerSide,
  schemesMirrored,
  schemesTurned,
} from "../../../view/loose-schemes.js";
import { schemesWithStrip } from "../../../view/mission-schemes.js";
import { SCHEME_ATTACHMENT_ROWS, schemeAttachmentStripsHeight } from "../../../view/scheme-attachment-layout.js";
import { looseTokenStrips } from "../../../view/scheme-token-strips.js";
import { type SchemesExtent, placeStrip, placeWideStrip, type StripPlace } from "../../../view/scenario-strip.js";
import { TALL_METER_GROWTH } from "../../../view/threat-meter-layout.js";
import { drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemeAttachments, drawSchemeStack, drawScrollingRows, drawStripAcross } from "../schemes.js";
import { edgeState } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { drawTuckedRow } from "../tucked-row.js";
import { schemeNoteUnder } from "../../../view/scheme-note.js";
import { SCHEME_ASPECT, schemesPlaces } from "../../../view/card-group.js";
import { hostOfGroup } from "../../../view/stack-state.js";
import { drawBesideGroups, drawCardGroup } from "./card-group.js";
import { tagCard, tagPlate } from "./card-parts.js";
import { paintScheme, SCHEME_READ, schemeHolders, schemeItem, showsWhole } from "./group-items.js";
import { drawDangerPlate } from "./danger-plate.js";
import { roomBesideSchemes, takeBesideSchemes } from "./beside-schemes.js";
import { lightFocusedCaptive } from "./captive-tile.js";
import { drawCardMarks } from "./marks.js";
import { drawScenarioStrip, stripExtra } from "./scenario-strip.js";
import { foldedChips, type StripItems } from "../../../view/loose-strip-items.js";
import { INK_EDGE, drawThreatBar, paintSchemeTile } from "./scheme-tile.js";
import { shownName } from "../../../view/shown-name.js";
import { isWideTable } from "../../../view/wide-table.js";
import { appSession } from "../../../session.js";

const LINE_GAP = 3;
/** A row of cards tucked under a full card: its header strip and the small backs. */
const TUCKED_ROW_HEIGHT = 60;

/** One line a scheme draws by its card: how tall it is, and drawing it, which returns what registers its taps. */
interface SchemeLine {
  readonly height: (width: number, look: LooseSchemeLook) => number;
  readonly draw: (rect: Rect, look: LooseSchemeLook) => (() => void) | void;
}

/** A tap on the scheme: the usual one, or the stack's front card's fan and swipe. */
type SchemeTap = { readonly onTap: () => void; readonly drag?: RowDrag };

/** What `scheme` says beside its card, in the order a scheme row says it. */
function schemeLines(ctx: BoardDrawContext, scheme: SchemePanel, tap?: SchemeTap): SchemeLine[] {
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
      drawFootStrip(scene, rect, text, tone, 1, tag);
      return onScheme(rect);
    },
  });
  // A plain "Side scheme" says nothing the card does not.
  const subtitle = scheme.areaLabel ? `${scheme.subtitle} · ${scheme.areaLabel}` : scheme.subtitle;
  if (subtitle !== t("board.subtitle.sideScheme")) lines.push(strip(subtitle, "note"));
  if (scheme.crisisNote) lines.push(strip(scheme.crisisNote, "threat"));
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
  for (const token of looseTokenStrips(scheme))
    lines.push(strip(token.text, token.kind === "acceleration" ? "threat" : "note"));
  if (scheme.tuckedCount > 0 && scheme.tuckedLabel) {
    const tuckedLabel = scheme.tuckedLabel;
    if (scheme.targetNote) lines.push(strip(scheme.targetNote, "note"));
    lines.push({
      height: (width, look) => (look === "card" ? TUCKED_ROW_HEIGHT : footStripLayout(tuckedLabel, width).height),
      draw: (rect) => {
        const row = drawTuckedRow(ctx, rect, scheme, 1, tuckedLabel);
        if (row.height > 0) return row.addTapTargets;
        drawFootStrip(scene, rect, tuckedLabel, "note", 1);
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
        return drawSchemeAttachments(ctx, strips, scheme.attachments, 1, drag);
      },
    });
  }
  const usable = ctx.controller.abilityLine(id);
  const ability = usable ?? ctx.controller.formLockedAbilityLine(id);
  if (ability) {
    lines.push(strip(ability, usable ? "ability" : "note"));
  }
  return lines;
}

const linesHeight = (lines: readonly SchemeLine[], width: number, look: LooseSchemeLook): number =>
  lines.reduce((total, line) => total + line.height(width, look) + LINE_GAP, lines.length > 0 ? -LINE_GAP : 0);

/** The picture of a scheme lying on the table: a whole card, or a tile cut from it with its name over the bar. */
function drawPicture(ctx: BoardDrawContext, item: LooseSchemeRow, scheme: SchemePanel): void {
  const { scene } = ctx;
  const { card, look } = item;
  const state = edgeState(ctx.controller.selection, scheme.instanceId);
  const ground = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    paintLooseCard(g, { x: at.x - 3, y: at.y - 3, width: at.width + 6, height: at.height + 6 }, state);
    // Ink out to the frame's own edge, or the paper of its panel shows as specks at the corners.
    fillCardShape(g.fillStyle(surface.ink.hex, 1), at, 2);
    fillCardShape(g.fillStyle(surface.parchment.hex, 1), at);
  };
  const under = scene.add.graphics();
  ground(under, card);
  const key = ctx.art.request(scene, scheme.art);
  const drawn = drawArt(scene, key, card, look === "card" ? {} : { fit: "cover", focusY: 0.3 });
  tagCard(drawn, card, ground, under);
  const edge = scene.add.graphics();
  const meter = looseMeterRect(item.rect);
  if (look === "card") {
    drawDangerPlate(ctx, card, Math.min(meter.y, card.y + card.height), scheme);
    if (drawn) return;
    const name = scene.add
      .text(
        card.x + card.width / 2,
        card.y + card.height / 2 - 8,
        shownName(appSession().store.state.game, scheme.instanceId, scheme.name),
        {
          ...textStyle(typeRole.rowTitle, surface.ink.hex),
          align: "center",
        },
      )
      .setOrigin(0.5);
    fitWrapped(name, card.width - 16, 3, typeRole.rowTitle.size);
    return;
  }
  // The "tall" Threat bar grows upward from `meter`, so the name stands higher over it.
  const nameY = meter.y - (ctx.threatMeterStyle === "tall" ? TALL_METER_GROWTH + 10 : 11);
  const band: Rect = {
    x: card.x + 2,
    y: nameY - 9,
    width: card.width - 4,
    height: card.y + card.height - nameY + 7,
  };
  edge.fillStyle(surface.ink.hex, 0.82).fillRect(band.x, band.y, band.width, band.height);
  tagPlate([edge], "shade", band);
  const said = shownName(appSession().store.state.game, scheme.instanceId, scheme.name);
  const name = label(scene, card.x + 8, nameY, said, typeRole.rowTitle, surface.paper.hex, 1).setOrigin(0, 0.5);
  fitWrapped(name, card.width - 16, 1, typeRole.rowTitle.size);
  drawDangerPlate(ctx, card, band.y, scheme);
}

/** One scheme where `item` puts it, with its bar, its lines and its taps. */
function drawLooseScheme(ctx: BoardDrawContext, item: LooseSchemeRow, scheme: SchemePanel, tap?: SchemeTap): void {
  drawBesideGroups(ctx, scheme.instanceId, {
    look: `loose ${item.look}`,
    cut: item.look !== "card",
    rect: item.rect,
    draw: (at) => paintLooseScheme(at, item, scheme, tap),
  });
}

function paintLooseScheme(ctx: BoardDrawContext, item: LooseSchemeRow, scheme: SchemePanel, tap?: SchemeTap): void {
  const id: InstanceId = scheme.instanceId;
  if (item.look !== "card") return paintSchemeTile(ctx, item.rect, scheme);
  ctx.frame.hitRects.set(id, item.rect);
  ctx.frame.hoverSizeRects.set(id, item.card);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: item.card.width });
  drawPicture(ctx, item, scheme);
  const targets: (() => void)[] = [];
  let y = item.lines.y;
  for (const line of schemeLines(ctx, scheme, tap)) {
    const height = line.height(item.lines.width, item.look);
    const register = line.draw({ x: item.lines.x, y, width: item.lines.width, height }, item.look);
    if (register) targets.push(register);
    y += height + LINE_GAP;
  }
  drawThreatBar(ctx, item.rect, scheme);
  drawCardMarks(ctx, item.card, id);
  ctx.makeTapTarget(item.rect, id, tap?.onTap ?? (() => ctx.controller.onCharacterTap(id)), tap?.drag);
  for (const register of targets) register();
}

/** Stack schemes: the fanned stack of the usual table, its front card a loose one. */
function drawLooseStack(ctx: BoardDrawContext, rect: Rect, all: readonly SchemePanel[]): boolean {
  // Built once: each build asks the controller what is legal, and the layout measures at many widths.
  const built = all.map((scheme) => schemeLines(ctx, scheme));
  const lines = (width: number): number => Math.max(...built.map((each) => linesHeight(each, width, "card")));
  const stack = looseStackLayout(rect, all.length, lines, ctx.standardZones.threat?.height);
  if (!stack) return false;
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
  const { slots } = looseSchemeTiles(rect, { mains, sides: all.length - mains, scale: ctx.tableScale });
  drawStripAcross(ctx, rect, all, slots, (rowCtx, at, index) => paintSchemeTile(rowCtx, at, all[index]!, INK_EDGE), {
    x: rect.x - 4,
    y: rect.y - 4,
    width: rect.width + 8,
    height: rect.height + 9,
  });
}

/** What the schemes' list is laid out from, the same whether it is measured for the strip or drawn. */
function listInput(ctx: BoardDrawContext, model: BoardModel): LooseSchemeInput {
  const standard = ctx.standardZones.threat;
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  const lines = all.map((scheme) => schemeLines(ctx, scheme));
  return {
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
    linesHeight: (index, width, look) => linesHeight(lines[index]!, width, look),
    // A stack that gave way to a prompt lists every scheme large, as on the usual table; so does one of a lone scheme.
    large: ctx.largeSchemes || ctx.schemeStack,
    ...(standard ? { standardHeight: standard.height } : {}),
    mirrored: schemesMirrored(ctx.standardZones),
    wide: isWideTable(ctx.scene.scale.gameSize),
  };
}

/**
 * Whether the side schemes lie as a group that fans out: once they and the main scheme cannot all lie as whole cards.
 * `input`: what their list is laid out from, or null for one row of tiles.
 */
function groupsSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel, input: LooseSchemeInput | null): boolean {
  if (!ctx.cardGroups || model.sideSchemes.length === 0) return false;
  // One row of tiles stays that, only lower, while every side scheme has a tile that reads.
  if (!input) return ctx.stacks.opened === "schemes" || !tilesRead(ctx, rect, model);
  if (ctx.schemeStack && !villainsOut(ctx)) return false;
  if (villainsOut(ctx)) return true;
  const list = looseSchemeLayout(rect, input);
  return list.viewport !== null || list.rows.some((row) => row.look !== "card");
}

/** The narrowest side scheme tile of one row whose name and threat still read. */
const TILE_READ = 96;

function tilesRead(ctx: BoardDrawContext, rect: Rect, model: BoardModel): boolean {
  const mains = 1 + model.extraMainSchemes.length;
  const row = looseSchemeTiles(rect, { mains, sides: model.sideSchemes.length, scale: ctx.tableScale });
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
  const sidesOpen = ctx.stacks.opened === "schemes";
  ctx.stacks.holderAnswers("schemes", schemeHolders(sides));
  const usual = schemesPlaces(rect, {
    mains: mains.length,
    sides: sides.length,
    sidesOpen,
    small: villainsOut(ctx) && !sidesOpen,
    // A low row has no height for the side schemes under the main one.
    low: across && !sidesOpen,
  });
  const places = schemesMirrored(ctx.standardZones) ? schemesTurned(rect, usual) : usual;
  mains.forEach((scheme, index) => {
    const card = places.mains[index]!;
    const others = [...places.mains.filter((other) => other !== card), ...(places.sides ? [places.sides] : [])];
    const { height } = footStripLayout(scheme.subtitle, card.width);
    const note = scheme.perRound && showsWhole(ctx, card, scheme) ? schemeNoteUnder(card, rect, others, height) : null;
    drawBesideGroups(ctx, scheme.instanceId, {
      look: showsWhole(ctx, card, scheme) ? "whole" : "tile",
      cut: !showsWhole(ctx, card, scheme),
      rect: card,
      draw: (at) => {
        paintScheme(at, card, card, scheme);
        if (note) drawFootStrip(at.scene, note, scheme.subtitle, "note", 1);
      },
    });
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
    sheet: () =>
      ctx.openPile(
        words,
        sides.map((scheme) => scheme.instanceId),
      ),
  });
  // A question about one of these fans the schemes out, as one about a scheme does.
  ctx.stacks.lies(
    "schemes",
    schemeHolders(sides).flatMap((each) => each.holds),
    true,
  );
}

/** How far the schemes' own drawing reaches in `rect`: what they leave is the scenario strip's to take. */
function schemesExtent(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  input: LooseSchemeInput | null,
): SchemesExtent {
  if (groupsSchemes(ctx, rect, model, input)) return extentOf([rect]);
  const mains = 1 + model.extraMainSchemes.length;
  const sides = model.sideSchemes.length;
  if (!input) {
    const { slots } = looseSchemeTiles(rect, { mains, sides, scale: ctx.tableScale });
    return { ...extentOf(slots), main: slots[0]! };
  }
  if (ctx.schemeStack && mains + sides > 1) return extentOf([rect]);
  return looseSchemesExtent(rect, input);
}

export function drawLooseSchemes(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  options: { readonly across?: boolean } = {},
): void {
  drawSchemeArea(ctx, rect, model, options);
  lightFocusedCaptive(ctx, model);
}

function drawSchemeArea(
  ctx: BoardDrawContext,
  rect: Rect,
  table: BoardModel,
  options: { readonly across?: boolean },
): void {
  const across = options.across === true;
  const wide = isWideTable(ctx.scene.scale.gameSize);
  const input = (model: BoardModel, strip: StripItems | undefined) => {
    const mains = 1 + model.extraMainSchemes.length;
    const sides = model.sideSchemes.length;
    return {
      across,
      chips: strip ? foldedChips(strip) : 0,
      ...(across
        ? {
            rowRight: (rest: Rect): number =>
              extentOf(looseSchemeTiles(rest, { mains, sides, scale: ctx.tableScale }).slots).right,
          }
        : { cardsAt: schemesMirrored(ctx.standardZones) ? ("end" as const) : ("start" as const) }),
    };
  };
  const listOf = (at: BoardModel): LooseSchemeInput | null => (across ? null : listInput(ctx, at));
  type Place = StripPlace & { readonly list: LooseSchemeInput | null };
  const { model, laid } = schemesWithStrip(table, stripExtra(ctx), (at, strip): Place => {
    const list = listOf(at);
    const { rest, strip: chips } = roomBesideSchemes(ctx, rect, at, input(at, strip));
    if (chips) return { schemes: rest, strip: chips, folded: true, beside: false, list };
    const inner = schemesInnerSide(ctx.standardZones, rest, ctx.scene.scale.gameSize.width);
    const headed = new Set(strip.headings.keys());
    const extent = (from: LooseSchemeInput | null) => schemesExtent(ctx, rest, at, from);
    if (!wide) return { ...placeStrip(rest, extent(list), strip.entries, headed, foldedChips(strip), inner), list };
    const loose = list && { ...list, wide: false };
    const used = (packs: boolean) => extent(packs ? list : loose);
    const place = placeWideStrip(rest, used, strip.entries, headed, foldedChips(strip), inner);
    return { ...place, list: place.packs ? list : loose };
  });
  const { rest } = takeBesideSchemes(ctx, rect, model, input(model, laid?.strip));
  if (!laid) return drawSchemesIn(ctx, rest, model, listOf(model));
  const { place } = laid;
  drawSchemesIn(ctx, place.schemes, model, place.list, place.beside);
  drawScenarioStrip(ctx, place.strip, laid.strip, place);
}

function drawSchemesIn(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  input: LooseSchemeInput | null,
  besideStrip = false,
): void {
  if (groupsSchemes(ctx, rect, model, input)) return drawGroupedSchemes(ctx, rect, model, input === null);
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  // Stack schemes is ignored here: a row already shows every scheme, and has no height for a deck.
  if (!input) {
    drawLooseSchemeRow(ctx, rect, all, 1 + model.extraMainSchemes.length);
    return;
  }
  if (ctx.schemeStack && all.length > 1 && drawLooseStack(ctx, rect, all)) return;
  const list = looseSchemeLayout(rect, { ...input, besideStrip });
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
