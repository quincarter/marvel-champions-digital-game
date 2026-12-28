/**
 * A loose scheme as a tile of its picture, at any size, with what both kinds of it share with a whole card: its threat
 * bar and the captives it holds. `./schemes.ts` and `./tiles/schemes.ts` place them.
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
  type SchemePanel,
  attachmentChipDamageTag,
  attachmentChipText,
  scenarioAreaTag,
} from "../../../view/board-model.js";
import type { Rect } from "../../../view/layout.js";
import {
  MAIN_SCHEME_ART,
  SIDE_SCHEME_ART,
  type SchemeTileLine,
  isSidewaysScan,
  placeTileLines,
  schemeTileLines,
  tileTextPlace,
  windowCrop,
} from "../../../view/loose-scheme-tiles.js";
import { looseMeterRect } from "../../../view/loose-schemes.js";
import { threatFromValue } from "../../../view/threat-motion.js";
import { threatMeterLayout } from "../../../view/threat-meter-layout.js";
import { drawFootStrip, openTucked, urgentFirst } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawSchemeAttachments } from "../schemes.js";
import { answersOnTable, edgeState, looseDim, tileDim } from "../selection.js";
import { addTapTarget } from "../tap-target.js";
import { fanPick } from "./fan-pick.js";
import { drawCardMarks } from "./marks.js";
import { pictureTilePlan, tagRoomOf } from "../../../view/picture-tile.js";
import { schemePlates } from "../../../view/scheme-plates.js";
import { attachedPlates, drawAttached, tapAttached } from "./tiles/attached.js";
import { drawTileCounter, drawTileName, drawTilePlate } from "./tiles/tile-parts.js";

/** A tile at least this wide and high has room for the lines a row's tile says in words. */
const WORDS = { width: 150, height: 90 } as const;
const saysWords = (rect: Rect): boolean => rect.width >= WORDS.width && rect.height >= WORDS.height;

/** `skewX(-8deg)`: how far a bar's edge leans per pixel of height. */
const LEAN = Math.tan((8 * Math.PI) / 180);

/** A captive's line: its name, hit points and usable ability, tagged with its marks. */
export function captiveWords(ctx: BoardDrawContext, id: InstanceId): { readonly text: string; readonly tag: string } {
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
export function drawCaptive(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, id: InstanceId): () => void {
  const selection = ctx.controller.selection;
  const { text, tag } = captiveWords(ctx, id);
  if (answersOnTable(selection, id)) paintCardPanel(ctx.scene.add.graphics(), rect, edgeState(selection, id));
  drawFootStrip(ctx.scene, rect, text, "threat", looseDim(ctx, id), tag);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.captivesShown.add(id);
  // A pick is taken by the tap target itself; otherwise a press reads the captives large.
  return () => ctx.makeTapTarget(rect, id, () => openCaptives(ctx, scheme));
}

/** The cards `scheme` holds, large over the table. */
function openCaptives(ctx: BoardDrawContext, scheme: SchemePanel): void {
  const entries = (ctx.tableMarks?.captives.get(scheme.instanceId) ?? []).flatMap((id) => {
    const panel = ctx.captivePanel?.(id);
    if (!panel) return [];
    const pick = fanPick(ctx, id);
    const words = [
      panel.hp ? t("board.note.hp", { current: panel.hp.current, max: panel.hp.max }) : "",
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
export const INK_EDGE: BarEdge = { color: surface.ink.hex, width: 3 };
/** The line round a picture tile's bar, which says that an empty one is a bar and not a black band over the art. */
export const TILE_BAR_EDGE: BarEdge = { color: signal.caution.hex, width: 1.5 };

/** The threat bar at the foot of `rect`, with its count in the Threat bar setting's style, sliding on a change. */
export const drawThreatBar = (
  ctx: BoardDrawContext,
  rect: Rect,
  scheme: SchemePanel,
  dim: number,
  edge?: BarEdge,
): void => drawThreatBarIn(ctx, looseMeterRect(rect), scheme, dim, ctx.threatMeterStyle, edge);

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

/**
 * A row tile's picture: the card's art, cut from its scan. On a tile with room for words the whole small card lies at the
 * right end instead under Large schemes, and where the art cannot be told from the text (a pack's own card, or one not
 * printed sideways). In a smaller tile that card would be a speck on black, so the picture fills it there.
 * Returns the width that leaves for the name, the lines and the bar.
 */
export function drawTilePicture(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, dim: number): number {
  const { scene } = ctx;
  const under = scene.add.graphics();
  under.fillStyle(surface.ink.hex, 0.45 * dim).fillRect(rect.x, rect.y + 4, rect.width, rect.height);
  paintCardPanel(
    under,
    { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 },
    edgeState(ctx.controller.selection, scheme.instanceId),
  );
  // Out to the frame's own edge: the panel is paper, which would show as specks between the two at the corners.
  fillCardShape(under.fillStyle(surface.ink.hex, 1), rect, 2);
  let textWidth = rect.width;
  const given = ctx.art.request(scene, scheme.art);
  if (given && scene.textures.exists(given)) {
    const table = scene.textures.get(given).getSourceImage();
    const window = scheme.isMain ? MAIN_SCHEME_ART : SIDE_SCHEME_ART;
    const template = !isPackArtKey(given) && isSidewaysScan(table.width, table.height);
    if (saysWords(rect) && (ctx.largeSchemes || !template)) {
      const width = Math.min(Math.round(rect.height * 1.4), Math.round(rect.width * 0.5));
      const slot = { x: rect.x + rect.width - width, y: rect.y, width, height: rect.height };
      if (drawArt(scene, given, slot, { alpha: dim })) textWidth -= width;
    } else if (template) {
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
    } else drawArt(scene, given, rect, { alpha: dim, fit: "cover", focusY: 0.3 });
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
      if (note.instanceIds.length === 0 || ctx.covered) return onScheme;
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
  paintCardPanel(g, rect, edgeState(selection, card));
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
function drawSchemeTile(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, edge?: BarEdge): void {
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

/** A scheme as a tile of its picture, at whatever size it has: with its lines in words, or its marks as icons. */
export function paintSchemeTile(
  ctx: BoardDrawContext,
  rect: Rect,
  scheme: SchemePanel,
  edge: BarEdge = TILE_BAR_EDGE,
): void {
  if (saysWords(rect)) drawSchemeTile(ctx, rect, scheme, edge);
  else drawSmallScheme(ctx, rect, scheme);
}

/** The whole printed card, its threat over its foot: a scheme opened out of its stack. */
export function paintWholeScheme(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel, shown: Rect = rect): void {
  const { scene, controller } = ctx;
  const id = scheme.instanceId;
  const dim = tileDim(controller.selection, id);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: rect.width });
  const edge = edgeState(controller.selection, id);
  const grown = { x: rect.x - 3, y: rect.y - 3, width: rect.width + 6, height: rect.height + 6 };
  const under = scene.add.graphics();
  paintCardPanel(under, grown, edge);
  fillCardShape(under.fillStyle(surface.ink.hex, 1), rect, 2);
  if (!drawArt(scene, ctx.art.request(scene, scheme.art), rect, { alpha: dim })) {
    const name = { rect: { ...rect, y: rect.y + rect.height * 0.3, height: 30 }, lines: 2 } as const;
    drawTileName(scene, name, scheme.name, false, dim);
  }
  if (controller.abilityLine(id) !== null && controller.selection.kind === "idle")
    strokeCardShape(scene.add.graphics().lineStyle(2.5, signal.caution.hex, 1), rect);
  const meter: Rect = { x: shown.x + 4, y: rect.y + rect.height - 22, width: shown.width - 8, height: 18 };
  drawThreatBarIn(ctx, meter, scheme, dim, "outline", TILE_BAR_EDGE);
  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
}

/** Something lies on or under `scheme` that its printed card does not show. */
export const saysMore = (ctx: BoardDrawContext, scheme: SchemePanel): boolean =>
  scheme.attachments.length > 0 ||
  scheme.tuckedCount > 0 ||
  scheme.counters.length > 0 ||
  (scheme.areaNotes ?? []).length > 0 ||
  (ctx.tableMarks?.captives.get(scheme.instanceId) ?? []).length > 0 ||
  (ctx.tableMarks?.byCard.get(scheme.instanceId) ?? []).length > 0;

/** A scheme too small for lines of words: its art, icons on plates, its name and its threat. */
function drawSmallScheme(ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel): void {
  const { scene, controller } = ctx;
  const id = scheme.instanceId;
  const dim = tileDim(controller.selection, id);
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);
  ctx.frame.largeSchemeShapes.set(id, { mode: "foot", cardWidth: rect.width });
  const usable = controller.abilityLine(id) !== null;
  const attached = urgentFirst(ctx, scheme.attachments);
  const plates = [
    ...schemePlates(scheme, {
      usable,
      locked: usable ? null : controller.formLockedAbilityLine(id),
      marks: ctx.tableMarks?.byCard.get(id) ?? [],
    }),
    ...attachedPlates(ctx, attached),
  ];
  const plan = pictureTilePlan({
    rect,
    stats: [],
    bar: true,
    hero: false,
    counters: scheme.counters.length,
    attachments: scheme.attachments.length,
    plates,
    name: scheme.name,
  });
  ctx.frame.tagRooms.set(id, tagRoomOf(rect, plan));
  drawTilePicture(ctx, rect, scheme, dim);
  const shade = scene.add.graphics().fillStyle(surface.ink.hex, 0.6);
  // Under the name alone: the art shows round the bar.
  shade.fillRect(rect.x, plan.name.rect.y, rect.width, plan.name.rect.height);
  if (usable && controller.selection.kind === "idle")
    strokeCardShape(shade.lineStyle(2.5, signal.caution.hex, 1), rect);
  drawTileName(scene, plan.name, scheme.name, false, dim);
  if (plan.bar) drawThreatBarIn(ctx, plan.bar, scheme, dim, "outline", TILE_BAR_EDGE);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (at) drawTilePlate(scene, at, plan.shortened ? (plate.short ?? plate.words) : plate.words, plate.tone, dim);
  });
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);
  plan.counters.forEach((at, index) => drawTileCounter(scene, at, scheme.counters[index]!.count, dim));
  drawAttached(ctx, plan, attached, dim);

  ctx.makeTapTarget(rect, id, () => controller.onCharacterTap(id));
  const under = scheme.tucked.map((card) => card.instanceId);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    if (!at) return;
    if (plate.tucked) openTucked(ctx, at, under, id);
    const { area } = plate;
    if (area === undefined || ctx.covered) return;
    const open = (): void => ctx.openScenarioArea(area);
    addTapTarget(scene, at, { onTap: open, onInspect: open, ...ctx.rowDrag });
  });
  tapAttached(ctx, plan, attached, plates, id);
}
