/**
 * One card in play as a tile of its picture (`view/picture-tile.ts` places what is on it): the art cut from the scan,
 * the live numbers, and every word the cropped card no longer says. It answers a press, moves and takes focus as the
 * whole card does (`../../character-panel.ts`).
 */

import type Phaser from "phaser";
import { ownArt } from "../../card-lift.js";
import { tagPlate, tagVeil } from "../card-parts.js";
import type { InstanceId } from "@mc/engine";
import { appSession } from "../../../../session.js";
import { accent, looseStatHue, surface } from "../../../../tokens.js";
import { fillCardShape } from "../../../../ui/card-frame.js";
import { pipLabel, type CharacterPanel } from "../../../../view/board-model.js";
import { isDrawnStatus } from "../../../../view/log-lines.js";
import { consequentialMarks } from "../../../../view/combat-badges.js";
import type { Rect } from "../../../../view/layout.js";
import {
  isMiniCard,
  miniPlates,
  pictureTilePlan,
  tagRoomOf,
  type PictureTilePlan,
} from "../../../../view/picture-tile.js";
import { shownName } from "../../../../view/shown-name.js";
import { tilePlates, type PlateFacts, type TonedPlate } from "../../../../view/tile-plates.js";
import {
  BADGE_STAT,
  drawDefeatFlash,
  drawStatusClearFlash,
  makeAttachedTap,
  hitShake,
  openTucked,
  stampFade,
  statusEntries,
  statusTagWords,
  TILT_SHADE,
  turnSideways,
  urgentFirst,
} from "../../character-panel.js";
import type { BoardDrawContext } from "../../context.js";
import { drawHealthBar } from "../health-bar.js";
import { marksOn } from "../marks.js";
import { attachedPlates, drawAttached, saysMark, tapAttached } from "./attached.js";
import { drawStatChip } from "../../stat-chip.js";
import { schemeFirst, statMarks } from "../../../../view/stat-chip.js";
import { drawTileCounter, drawTileGround, drawTileName, drawTilePlate } from "./tile-parts.js";

export interface PictureTileOptions {
  /** The player's own identity: a cream frame, a leaning name plate and a green bar. */
  readonly hero?: boolean;
  /** Its form and aspect, over the name. */
  readonly form?: string;
  /** Team-Up pictures on it: what a tile with no room for them says instead. Their places come back. */
  readonly rings?: { readonly count: number; readonly words: string };
  /** Places on the tile for what is drawn over it (the first player token, a dealt pile). */
  readonly keep?: readonly Rect[];
  /** The card this one hangs on, which answers a target only it can (`makeAttachedTap`). */
  readonly host?: InstanceId;
  readonly lead?: NonNullable<PlateFacts["lead"]>;
  readonly notes?: readonly string[];
  /** Its count loses the game: a red stripe down its side. */
  readonly losing?: boolean;
}

export function drawPictureTile(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  options: PictureTileOptions = {},
): readonly Rect[] {
  const { scene, controller } = ctx;
  const id = panel.instanceId;
  const hero = options.hero === true;
  const dim = panel.defeat ? 0.5 : 1;
  const firstDrawn = scene.children.list.length;
  ctx.frame.hitRects.set(id, rect);
  ctx.frame.hoverSizeRects.set(id, rect);

  const usable = controller.abilityLine(id) !== null;
  const tiles = schemeFirst(panel.stats).flatMap((tile) =>
    tile.label === "HP" ? [] : [{ ...tile, label: tile.label }],
  );
  const costs = consequentialMarks(panel);
  const stats = tiles.map((tile) => {
    // A dot for each damage using it costs an ally, as its card prints them.
    const cost = costs.find((mark) => mark.stat === tile.label)?.value ?? 0;
    return { label: tile.label, value: tile.value, extra: `${statMarks(tile)}${"•".repeat(cost)}` };
  });
  const attached = urgentFirst(ctx, panel.attachments);
  const mini = !hero && panel.hp === null && isMiniCard(rect);
  const platesWith = (notes: readonly string[]): readonly TonedPlate[] =>
    mini ? miniPlates(platesOf(notes), rect) : platesOf(notes);
  const platesOf = (notes: readonly string[]): readonly TonedPlate[] => [
    ...tilePlates(panel, {
      usable,
      refused: controller.refusedAbilityLines(id),
      status: statusTagWords,
      marks: marksOn(ctx, id).filter((mark) => !saysMark(ctx, attached, mark)),
      ...(options.lead ? { lead: options.lead } : {}),
      notes,
      width: rect.width,
    }),
    ...attachedPlates(ctx, attached),
  ];
  const name = mini ? "" : shownName(appSession().store.state.game, id, panel.name);
  const tile = {
    rect,
    stats,
    bar: panel.hp !== null,
    hero,
    ...(options.form ? { form: options.form } : {}),
    keep: options.keep ?? [],
    counters: panel.counters.length,
    attachments: attached.length,
    name,
  };
  const notes = options.notes ?? [];
  let plates = platesWith(notes);
  let plan = pictureTilePlan({ ...tile, plates, rings: options.rings?.count ?? 0 });
  if (options.rings && plan.rings.length < options.rings.count) {
    plates = platesWith([...notes, options.rings.words]);
    plan = pictureTilePlan({ ...tile, plates });
  }

  const idleUse = usable && controller.selection.kind === "idle";
  drawTileGround(ctx, rect, id, panel.art, dim, {
    hero,
    usable: idleUse,
    mini,
    shadeFrom: mini ? rect.y + rect.height : plan.name.rect.y,
    ...(plan.form ? { pictureFoot: plan.form.rect.y } : {}),
  });
  if (options.losing) {
    const stripe: Rect = { x: rect.x, y: rect.y, width: 5, height: rect.height };
    const red = scene.add.graphics().fillStyle(accent.heroRed.hex, dim);
    red.fillRect(stripe.x, stripe.y, stripe.width, stripe.height);
    tagPlate([red], "losing", stripe);
  }
  const namePlate = mini ? null : drawTileName(scene, plan.name, name, hero, dim);
  ctx.frame.tagRooms.set(id, tagRoomOf(rect, plan, options.keep, namePlate));
  if (plan.form) drawTilePlate(scene, plan.form.rect, plan.form.words, "note", dim);
  plan.stats.forEach((at, index) => {
    const { label, value, extra } = stats[index]!;
    drawStatChip(
      scene,
      at,
      `${plan.labelled ? `${label} ` : ""}${value}${extra}`,
      looseStatHue[BADGE_STAT[label]].hex,
      dim,
    );
    ctx.frame.statRects.set(`${id}:${label}`, at);
  });
  plan.counters.forEach((at, index) => {
    const { count, name } = panel.counters[index]!;
    drawTileCounter(scene, at, count, name, dim);
  });
  drawPlates(ctx, rect, panel, plates, plan, dim);
  // After the plates: on a narrow bar the shield of a character nothing can hurt hangs up into their place.
  if (plan.bar) drawHealthBar(ctx, plan.bar, panel, dim);
  if (plan.morePlates) drawTilePlate(scene, plan.morePlates.rect, `+${plan.morePlates.count}`, "note", dim);

  drawAttached(ctx, plan, attached, dim);

  hitShake(ctx, id, firstDrawn, rect);
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(id));
  const turning = ctx.motion.exhaustMotion(id);
  if (panel.exhausted) {
    const dark = (g: Phaser.GameObjects.Graphics, at: Rect, grow = 3): void => {
      fillCardShape(g.fillStyle(surface.ink.hex, TILT_SHADE), at, grow);
    };
    const shade = scene.add.graphics();
    dark(shade, rect, 0);
    tagVeil(scene, firstDrawn, dark, shade);
  }
  if (panel.exhausted || turning)
    turnSideways(scene, rect, scene.children.list.slice(firstDrawn), panel.exhausted, turning, true);
  drawDefeatFlash(scene, rect, ctx.motion.defeatFlash(id));
  ownArt(ctx.frame, scene, id, firstDrawn);

  // The tile first, so what lies on it takes its own press.
  const press = (): void => controller.onCharacterTap(id);
  if (options.host) makeAttachedTap(ctx, rect, id, options.host, press);
  else ctx.makeTapTarget(rect, id, press);
  plates.forEach((plate, index) => {
    const at = plan.plates[index];
    const under = panel.tucked.map((card) => card.instanceId);
    // Counted in "+N", they open from there.
    const press = at ?? plan.morePlates?.rect;
    if (press && plate.tucked) openTucked(ctx, press, under, id);
  });
  tapAttached(ctx, plan, attached, plates, id);
  return plan.rings;
}

/** The plates, a fresh status stamping on, and one just gone fading out at the top right. */
function drawPlates(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  plates: readonly TonedPlate[],
  plan: PictureTilePlan,
  dim: number,
): void {
  const { scene } = ctx;
  plates.forEach(({ words, short, tone }, index) => {
    const at = plan.plates[index];
    if (!at) return;
    const from = scene.children.list.length;
    drawTilePlate(scene, at, plan.shortened ? (short ?? words) : words, tone, dim);
    // A plate that names an attached card stands for it, until that card has landed there.
    const { attached } = plates[index]!;
    if (attached) ownArt(ctx.frame, scene, attached, from);
    if (!isDrawnStatus(tone)) return;
    const stamp = ctx.motion.statusStamp(panel.instanceId, tone);
    if (stamp) stampFade(scene, from, at, stamp, "in");
  });
  statusEntries(ctx, panel)
    .filter((entry) => entry.ghost !== null)
    .forEach(({ status, count, ghost }, index) => {
      const at: Rect = { x: rect.x + rect.width - 20, y: rect.y + 5 + index * 16, width: 15, height: 14 };
      const from = scene.children.list.length;
      drawTilePlate(scene, at, pipLabel({ status, count }), status, dim);
      stampFade(scene, from, at, ghost!, "out");
    });
}
