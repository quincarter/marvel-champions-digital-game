/**
 * The schemes as sideways cards in a row, each with its threat bar at its foot and its lines under it; small tiles when
 * full cards do not fit (`view/loose-schemes.ts`). Where the layout asks for one row (`schemesAcross`), tiles of the
 * cards' art (`view/loose-scheme-tiles.ts`). Everything a scheme row of `../schemes.ts` says is one line here.
 */

import { appSession } from "../../../session.js";
import { shownName } from "../../../view/shown-name.js";
import type { InstanceId } from "@mc/engine";
import { artKeyFor, drawArt } from "../../../art/card-art.js";
import { isPackArtKey } from "../../../art/pack-art.js";
import { t } from "../../../i18n/translate.js";
import { signal, surface, threatMeter, typeRole } from "../../../tokens.js";
import { countTween } from "../../../ui/bound-tween.js";
import { fillCardShape, paintCardPanel, strokeCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitWrapped, label, paintThreatMeter } from "../../../ui/widgets.js";
import {
  attachmentChipDamageTag,
  attachmentChipText,
  scenarioAreaTag,
  type BoardModel,
  type SchemePanel,
} from "../../../view/board-model.js";
import { environmentAttachmentStrips } from "../../../view/environment-layout.js";
import { footStripLayout } from "../../../view/foot-strip-layout.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import {
  isSidewaysScan,
  looseSchemeTiles,
  MAIN_SCHEME_ART,
  placeTileLines,
  schemeTileLines,
  SIDE_SCHEME_ART,
  tileTextPlace,
  windowCrop,
  type SchemeTileLine,
} from "../../../view/loose-scheme-tiles.js";
import {
  LOOSE_OVERHANG,
  looseIconLines,
  looseMeterRect,
  looseSchemeLayout,
  looseStackLayout,
  schemesInnerSide,
  schemesMirrored,
  type LooseSchemeLook,
  type LooseSchemeRow,
} from "../../../view/loose-schemes.js";
import { SCHEME_ATTACHMENT_ROWS, schemeAttachmentStripsHeight } from "../../../view/scheme-attachment-layout.js";
import { schemeTokenStrips } from "../../../view/scheme-token-strips.js";
import { placeStrip, type SchemesExtent } from "../../../view/scenario-strip.js";
import { threatFromValue } from "../../../view/threat-motion.js";
import { TALL_METER_GROWTH, threatMeterLayout } from "../../../view/threat-meter-layout.js";
import { drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemeAttachments, drawSchemeStack, drawScrollingRows, drawStripAcross } from "../schemes.js";
import { answersOnTable, looseDim, targetState } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { drawTuckedRow } from "../tucked-row.js";
import { fanPick } from "./fan-pick.js";
import { slidesAs } from "../slide-tag.js";
import { drawCardMarks } from "./marks.js";
import { drawScenarioStrip, foldedChips } from "./scenario-strip.js";
import { stripItems } from "../../../view/loose-strip-items.js";

const LINE_GAP = 3;
/** A row of cards tucked under a full card: its header strip and the small backs. */
const TUCKED_ROW_HEIGHT = 60;
/** `skewX(-8deg)`: how far a bar's edge leans per pixel of height. */
const LEAN = Math.tan((8 * Math.PI) / 180);

/** One line a scheme draws by its card: how tall it is, and drawing it, which returns what registers its taps. */
interface SchemeLine {
  readonly height: (width: number, look: LooseSchemeLook) => number;
  readonly draw: (rect: Rect, look: LooseSchemeLook) => (() => void) | void;
}

/** A tap on the scheme: the usual one, or the stack's front card's fan and swipe. */
type SchemeTap = { readonly onTap: () => void; readonly drag?: RowDrag };

/** A captive's line: its name, hit points and usable ability, tagged with its marks. */
function captiveWords(ctx: BoardDrawContext, id: InstanceId): { readonly text: string; readonly tag: string } {
  const panel = ctx.captivePanel?.(id);
  const hp = panel?.hp ? ` · ${panel.hp.current}/${panel.hp.max}` : "";
  const ability = ctx.controller.abilityLine(id);
  const marks = ctx.tableMarks?.byCard.get(id) ?? [];
  return {
    text: `${panel ? shownName(appSession().store.state.game, id, panel.name) : ""}${hp}${ability ? ` · ${ability}` : ""}`,
    tag: [...marks.map((mark) => mark.words), t("board.mark.captive")].join(" · "),
  };
}

/** Draws a captive's line at `rect`, ringed as a card is while it can be picked; returns what registers its press. */
function drawCaptive(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, id: InstanceId): () => void {
  const selection = ctx.controller.selection;
  const { text, tag } = captiveWords(ctx, id);
  if (answersOnTable(selection, id)) paintCardPanel(ctx.scene.add.graphics(), rect, targetState(selection, id));
  drawFootStrip(ctx.scene, rect, text, "threat", looseDim(ctx, id), tag);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.captivesShown.add(id);
  // A pick is taken by the tap target itself; otherwise a press reads the captives large.
  return () => ctx.makeTapTarget(rect, id, () => openCaptives(ctx, scheme));
}

/** A captive ally under the scheme that holds it. */
function captiveLine(ctx: BoardDrawContext, scheme: SchemePanel, id: InstanceId): SchemeLine {
  const { text, tag } = captiveWords(ctx, id);
  return {
    height: (width) => Math.max(24, footStripLayout(text, width, tag.length * 7.2 + 8).height),
    draw: (rect) => drawCaptive(ctx, rect, scheme, id),
  };
}

/** The cards `scheme` holds, large over the table. */
function openCaptives(ctx: BoardDrawContext, scheme: SchemePanel): void {
  const entries = (ctx.tableMarks?.captives.get(scheme.instanceId) ?? []).flatMap((id) => {
    const panel = ctx.captivePanel?.(id);
    if (!panel) return [];
    const pick = fanPick(ctx, id);
    const words = [
      panel.hp ? `HP ${panel.hp.current}/${panel.hp.max}` : "",
      ...(ctx.tableMarks?.byCard.get(id) ?? []).map((mark) => mark.words),
      ctx.controller.abilityLine(id) ?? "",
      ...pick.lines,
    ];
    return {
      ...pick,
      key: id,
      id,
      art: panel.art,
      name: shownName(appSession().store.state.game, id, panel.name),
      lines: words.filter(Boolean),
      inspect: () => ctx.inspect(id),
    };
  });
  ctx.openAreaFan?.(
    t("board.strip.captives", {
      name: shownName(appSession().store.state.game, scheme.instanceId, scheme.name),
    }),
    entries,
  );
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

/** What a loose scheme's threat bar is filled with. */
export const looseBarFill = (scheme: Pick<SchemePanel, "playerScheme">): number =>
  scheme.playerScheme ? threatMeter.playerFill.hex : signal.caution.hex;

/** A skewed comic bar: `rect` leaning about its middle line `middle`. */
export function skewPath(g: Phaser.GameObjects.Graphics, rect: Rect, middle: number): Phaser.GameObjects.Graphics {
  const top = (middle - rect.y) * LEAN;
  const bottom = (middle - rect.y - rect.height) * LEAN;
  g.beginPath();
  g.moveTo(rect.x + top, rect.y);
  g.lineTo(rect.x + rect.width + top, rect.y);
  g.lineTo(rect.x + rect.width + bottom, rect.y + rect.height);
  g.lineTo(rect.x + bottom, rect.y + rect.height);
  g.closePath();
  return g;
}

interface BarEdge {
  readonly color: number;
  readonly width: number;
}
const INK_EDGE: BarEdge = { color: surface.ink.hex, width: 3 };
/** The line round a picture tile's bar, which says that an empty one is a bar and not a black band over the art. */
export const TILE_BAR_EDGE: BarEdge = { color: signal.caution.hex, width: 1.5 };

/** The threat bar at the foot of `rect`, with its count in the Threat bar setting's style, sliding on a change. */
const drawThreatBar = (ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, dim: number, edge?: BarEdge): void =>
  drawThreatBarIn(ctx, looseMeterRect(rect), scheme, dim, ctx.threatMeterStyle, edge);

/** A bar narrower than this has room for the count and not for the word after it. */
const WORDED_BAR = 100;

/** The bar in `meter`. */
export function drawThreatBarIn(
  ctx: BoardDrawContext,
  meter: Rect,
  scheme: SchemePanel,
  dim: number,
  style: BoardDrawContext["threatMeterStyle"],
  edge: BarEdge = INK_EDGE,
): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  // `paintThreatMeter` words, styles and places the count; its square bar goes to a graphics nothing shows.
  const unseen = scene.make.graphics({}, false);
  g.once("destroy", () => unseen.destroy());
  const count = scene.add
    .text(0, 0, "", textStyle(typeRole.statSmall, surface.ink.hex, dim))
    .setOrigin(0.5)
    .setFontSize(13);
  const fill = looseBarFill(scheme);
  const paint = (threat: number): void => {
    paintThreatMeter(unseen, count, meter, scheme, threat, dim, null, meter.height < 20 ? 11 : 14, style);
    if (meter.width < WORDED_BAR) {
      const now = Math.round(threat);
      count.setText(scheme.target === null ? `${now}` : `${now} / ${scheme.target}`).setFontSize(12);
    }
    const { bar, countBox } = threatMeterLayout(meter, style, count.width + 10);
    const middle = bar.y + bar.height / 2;
    g.clear();
    skewPath(g.fillStyle(surface.ink.hex, dim), bar, middle).fillPath();
    const ratio = scheme.meterMax ? Math.min(1, Math.max(0, threat) / scheme.meterMax) : 0;
    if (ratio > 0) skewPath(g.fillStyle(fill, dim), { ...bar, width: bar.width * ratio }, middle).fillPath();
    skewPath(g.lineStyle(edge.width, edge.color, dim), bar, middle).strokePath();
    if (!countBox) return;
    skewPath(g.fillStyle(surface.parchment.hex, dim), countBox, middle).fillPath();
    skewPath(g.lineStyle(1, surface.ink.hex, dim), countBox, middle).strokePath();
  };
  const tick = ctx.motion.threatTick(scheme.instanceId);
  if (!tick) return paint(scheme.threat);
  countTween(scene, g, {
    from: threatFromValue(scheme.threat, tick.tick),
    to: scheme.threat,
    durationMs: tick.remainingMs,
    onStep: paint,
  });
}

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
    targetState(ctx.controller.selection, scheme.instanceId),
  );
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

/**
 * A row tile's picture: the card's art, cut from its scan. The whole small card lies at the tile's right end instead
 * under Large schemes, and where the art cannot be told from the text (a pack's own card, or one not printed sideways).
 * Returns the width that leaves for the name, the lines and the bar.
 */
export function drawTilePicture(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, dim: number): number {
  const { scene } = ctx;
  const under = scene.add.graphics();
  under.fillStyle(surface.ink.hex, 0.45 * dim).fillRect(rect.x, rect.y + 4, rect.width, rect.height);
  paintCardPanel(
    under,
    { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 },
    targetState(ctx.controller.selection, scheme.instanceId),
  );
  under.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  let textWidth = rect.width;
  const given = ctx.art.request(scene, scheme.art);
  if (given && scene.textures.exists(given)) {
    const table = scene.textures.get(given).getSourceImage();
    const window = scheme.isMain ? MAIN_SCHEME_ART : SIDE_SCHEME_ART;
    if (!ctx.largeSchemes && !isPackArtKey(given) && isSidewaysScan(table.width, table.height)) {
      // The copy to draw is chosen by the size the whole card would be at this cut's scale.
      const { scale } = windowCrop(table, window, rect);
      const whole = { ...rect, width: table.width * scale, height: table.height * scale };
      const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
      const cut = windowCrop(scene.textures.get(key).getSourceImage(), window, rect);
      scene.add
        .image(rect.x - cut.crop.x * cut.scale, rect.y - cut.crop.y * cut.scale, key)
        .setOrigin(0, 0)
        .setScale(cut.scale)
        .setAlpha(dim)
        .setCrop(cut.crop.x, cut.crop.y, cut.crop.width, cut.crop.height);
    } else {
      const width = Math.min(Math.round(rect.height * 1.4), Math.round(rect.width * 0.5));
      const slot = { x: rect.x + rect.width - width, y: rect.y, width, height: rect.height };
      if (drawArt(scene, given, slot, { alpha: dim })) textWidth -= width;
    }
  }
  strokeCardShape(scene.add.graphics().lineStyle(3, surface.ink.hex, dim), rect);
  return textWidth;
}

/** One of a tile's lines, drawn at `rect`; returns what registers its taps. */
function drawTileLine(
  ctx: BoardDrawContext,
  rect: Rect,
  scheme: SchemePanel,
  line: SchemeTileLine,
  dim: number,
): (() => void) | void {
  const { scene } = ctx;
  const id = scheme.instanceId;
  const onScheme = (): void =>
    ctx.makeTapTarget(rect, id, () => ctx.controller.onCharacterTap(id), undefined, undefined, undefined, "answer", id);
  switch (line.kind) {
    case "attachments":
      // As strong as its strongest card, not as the scheme under it: either can be the choice without the other.
      return drawSchemeAttachments(
        ctx,
        [rect],
        line.attachments,
        Math.max(...line.attachments.map((chip) => looseDim(ctx, chip.instanceId))),
      );
    case "note": {
      const { note } = line;
      drawFootStrip(scene, rect, note.caption, note.urgent ? "threat" : "note", dim, scenarioAreaTag(note));
      if (note.instanceIds.length === 0) return onScheme;
      const open = (): void => ctx.openScenarioArea(note.name);
      return () => addTapTarget(scene, rect, { onTap: open, onInspect: open, ...ctx.rowDrag });
    }
    case "tucked": {
      drawFootStrip(scene, rect, line.text, "note", dim);
      const siblings = scheme.tucked.map((card) => card.instanceId);
      const first = siblings[0];
      return first ? () => ctx.makeTapTarget(rect, first, () => ctx.inspect(first, siblings)) : undefined;
    }
    case "text":
      drawFootStrip(scene, rect, line.text, line.tone, dim);
      return onScheme;
    case "captive":
      return drawCaptive(ctx, rect, scheme, line.id);
  }
}

/** A live card's button in the grid that covers the tile: its name, ringed as a card is, pressed as the card is. */
function drawLiveCell(ctx: BoardDrawContext, rect: Rect, chip: SchemePanel["attachments"][number]): () => void {
  const { scene } = ctx;
  const card = chip.instanceId;
  const selection = ctx.controller.selection;
  // The card's own: the scheme it is on may be out of the question while the card is not.
  const dim = looseDim(ctx, card);
  const g = scene.add.graphics();
  paintCardPanel(g, rect, targetState(selection, card));
  g.fillStyle(surface.ink.hex, 0.95 * dim).fillRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
  const damage = attachmentChipDamageTag(chip);
  // No marker for "usable": every cell of the grid can be pressed, and a narrow one has room for the name only.
  const words = [attachmentChipText(chip), ...(damage ? [damage] : [])].join(" · ");
  const name = label(
    scene,
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
    words,
    typeRole.label,
    surface.paper.hex,
    dim,
  )
    .setOrigin(0.5)
    .setAlign("center");
  fitWrapped(name, rect.width - 8, rect.height >= 30 ? 2 : 1, typeRole.label.size);
  ctx.frame.hitRects.set(card, rect);
  return () => ctx.makeTapTarget(rect, card, () => ctx.controller.onCharacterTap(card));
}

/** The "+N more" strip: Inspect of the scheme, which steps on to what is attached to it. */
function drawMoreLine(
  ctx: BoardDrawContext,
  rect: Rect,
  scheme: SchemePanel,
  { text, tone }: { readonly text: string; readonly tone: "note" | "ability" },
  hidden: readonly InstanceId[],
  dim: number,
): () => void {
  const id = scheme.instanceId;
  drawFootStrip(ctx.scene, rect, text, tone, dim);
  // With no list of its own, Inspect steps through all of the scheme: what is attached and what is tucked.
  const open = (): void => ctx.inspect(id);
  const card = hidden[0];
  // With a card left out the strip is its place, as "+N attached" is; else it is part of the scheme's own.
  if (!card) return () => ctx.makeTapTarget(rect, id, open, undefined, undefined, undefined, "answer", id);
  if (!ctx.frame.hitRects.has(card)) ctx.frame.hitRects.set(card, rect);
  return () => ctx.makeTapTarget(rect, card, open, undefined, undefined, undefined, "own");
}

/** One tile of the row: its picture, then its lines at the top, its name lower left and its bar along the foot. */
export function drawSchemeTile(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, edge?: BarEdge): void {
  const { scene } = ctx;
  const id = scheme.instanceId;
  const selection = ctx.controller.selection;
  const dim = looseDim(ctx, id);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: rect.width });
  const width = drawTilePicture(ctx, rect, scheme, dim);
  const place = tileTextPlace(rect, width, ctx.threatMeterStyle === "tall");
  const usable = ctx.controller.abilityLine(id);
  const ability = usable ?? ctx.controller.formLockedAbilityLine(id);
  // An attachment the player can press now: a target of the open decision, or one with an ability to use.
  const live = new Set(
    scheme.attachments
      .map((chip) => chip.instanceId)
      .filter((card) =>
        selection.kind === "idle" ? (ctx.marks?.usableAbilities.has(card) ?? false) : answersOnTable(selection, card),
      ),
  );
  const lines = schemeTileLines(scheme, {
    ability: ability ? { text: ability, usable: usable !== null } : null,
    live,
    captives: (ctx.tableMarks?.captives.get(id) ?? []).map((captive) => ({
      id: captive,
      ...captiveWords(ctx, captive),
    })),
  });
  const placed = placeTileLines(place.area, place.cover, lines);
  const targets: (() => void)[] = [];
  const hidden: InstanceId[] = [];
  // Drawn after the name and the bar: the live cards' grid lies over the name.
  const drawLines = (): void => {
    placed.lines.forEach((line, index) => {
      const slot = placed.slots[index];
      if (!slot) {
        if (line.kind === "attachments") hidden.push(...line.attachments.map((chip) => chip.instanceId));
        return;
      }
      const register =
        placed.grid && line.kind === "attachments"
          ? drawLiveCell(ctx, slot, line.attachments[0]!)
          : drawTileLine(ctx, slot, scheme, line, dim);
      if (register) targets.push(register);
    });
    if (!placed.more) return;
    // In the ability's colour when the scheme's own usable one is among them.
    const tone =
      usable !== null &&
      placed.lines.some((line, at) => !placed.slots[at] && line.kind === "text" && line.tone === "ability")
        ? "ability"
        : "note";
    targets.push(
      drawMoreLine(ctx, placed.more, scheme, { text: t("scheme.more", { count: placed.hidden }), tone }, hidden, dim),
    );
  };
  const plate = scene.add.graphics();
  const name = label(scene, rect.x + 10, place.nameY, scheme.name, typeRole.rowTitle, surface.paper.hex, dim).setOrigin(
    0,
    0.5,
  );
  fitWrapped(name, width - 20, 1, typeRole.rowTitle.size);
  plate.fillStyle(surface.ink.hex, 0.85 * dim).fillRect(rect.x + 2, place.nameY - 10, name.width + 16, 20);
  drawThreatBar(ctx, { ...rect, width }, scheme, dim, edge);
  drawLines();
  drawCardMarks(ctx, rect, id);
  ctx.makeTapTarget(rect, id, () => ctx.controller.onCharacterTap(id));
  for (const register of targets) register();
}

/** The schemes in one row of tiles, scrolling sideways past what fits, as the usual table's row does. */
function drawLooseSchemeRow(ctx: BoardDrawContext, rect: Rect, all: readonly SchemePanel[], mains: number): void {
  const { slots } = looseSchemeTiles(rect, { mains, sides: all.length - mains, scale: ctx.cardScale });
  drawStripAcross(ctx, rect, all, slots, (rowCtx, at, index) => drawSchemeTile(rowCtx, at, all[index]!), {
    x: rect.x - 4,
    y: rect.y - 4,
    width: rect.width + 8,
    height: rect.height + 9,
  });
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
  const used = schemesExtent(ctx, rect, model, options.across === true);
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
