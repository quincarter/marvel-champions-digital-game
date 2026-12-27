/**
 * The schemes as sideways cards in a row, each with its threat bar at its foot and its lines under it; small tiles when
 * full cards do not fit (`view/loose-schemes.ts`). Everything a scheme row of `../schemes.ts` says is one line here.
 */

import type { InstanceId } from "@mc/engine";
import { drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { signal, surface, threatMeter, typeRole } from "../../../tokens.js";
import { countTween } from "../../../ui/bound-tween.js";
import { fillCardShape, paintCardPanel, strokeCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitWrapped, label, paintThreatMeter } from "../../../ui/widgets.js";
import { scenarioAreaTag, type BoardModel, type SchemePanel } from "../../../view/board-model.js";
import { environmentAttachmentStrips } from "../../../view/environment-layout.js";
import { footStripLayout } from "../../../view/foot-strip-layout.js";
import type { RowDrag } from "../../../view/hand-scroll.js";
import type { Rect } from "../../../view/layout.js";
import {
  LOOSE_OVERHANG,
  looseIconLines,
  looseMeterRect,
  looseSchemeLayout,
  looseStackLayout,
  type LooseSchemeLook,
  type LooseSchemeRow,
} from "../../../view/loose-schemes.js";
import { SCHEME_ATTACHMENT_ROWS, schemeAttachmentStripsHeight } from "../../../view/scheme-attachment-layout.js";
import { schemeTokenStrips } from "../../../view/scheme-token-strips.js";
import { threatFromValue } from "../../../view/threat-motion.js";
import { TALL_METER_GROWTH, threatMeterLayout } from "../../../view/threat-meter-layout.js";
import { drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemeAttachments, drawSchemeStack, drawScrollingRows } from "../schemes.js";
import { dimAlpha, targetState } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { drawTuckedRow } from "../tucked-row.js";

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

/** The threat bar at the foot of `rect`, with its count in the Threat bar setting's style, sliding on a change. */
function drawThreatBar(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, dim: number): void {
  const { scene, threatMeterStyle: style } = ctx;
  const meter = looseMeterRect(rect);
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
    const { bar, countBox } = threatMeterLayout(meter, style, count.width + 10);
    const middle = bar.y + bar.height / 2;
    g.clear();
    skewPath(g.fillStyle(surface.ink.hex, dim), bar, middle).fillPath();
    const ratio = scheme.meterMax ? Math.min(1, Math.max(0, threat) / scheme.meterMax) : 0;
    if (ratio > 0) skewPath(g.fillStyle(fill, dim), { ...bar, width: bar.width * ratio }, middle).fillPath();
    skewPath(g.lineStyle(3, surface.ink.hex, dim), bar, middle).strokePath();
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
  const dim = dimAlpha(ctx.controller.selection, id);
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
  ctx.makeTapTarget(item.rect, id, tap?.onTap ?? (() => ctx.controller.onCharacterTap(id)), tap?.drag);
  for (const register of targets) register();
}

/** Stack schemes: the fanned stack of the usual table, its front card a loose one. */
function drawLooseStack(ctx: BoardDrawContext, rect: Rect, all: readonly SchemePanel[]): boolean {
  // Built once: each build asks the controller what is legal, and the layout measures at many widths.
  const built = all.map((scheme) => schemeLines(ctx, scheme, 1));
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

export function drawLooseSchemes(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const all = [model.mainScheme, ...model.extraMainSchemes, ...model.sideSchemes];
  if (ctx.schemeStack && all.length > 1 && drawLooseStack(ctx, rect, all)) return;
  const lines = all.map((scheme) => schemeLines(ctx, scheme, 1));
  const list = looseSchemeLayout(rect, {
    mains: 1 + model.extraMainSchemes.length,
    sides: model.sideSchemes.length,
    linesHeight: (index, width, look) => linesHeight(lines[index]!, width, look),
    // A stack that gave way to a prompt lists every scheme large, as on the usual table.
    large: ctx.largeSchemes || ctx.schemeStack,
    standardHeight: ctx.standardZones.threat?.height ?? rect.height,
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
