/**
 * A card on the table just hit by damage (#659): it shakes and flashes white as drawn (`struck.ts`). Both are tweens of
 * what was drawn, so over pictures of the table (`motion-picture.ts`) they wait for the hit with the rest of it.
 * `BoardMotion.struckAt` says when; nothing here runs on a table that is not of loose cards.
 */
import type { InstanceId } from "@mc/engine";
import type { Rect } from "../../../view/layout.js";
import { isPhoneBar } from "../../../view/loose-online.js";
import type { BoardDrawContext } from "../context.js";
import { tagGlow } from "./card-parts.js";
import { STRUCK_FLASH_MS, STRUCK_SHAKE_MS, struckFlash, struckFlashAlpha, struckShakeX } from "./struck.js";

/** Plays `apply` from `at` ms into a hit (negative: that long before it) to `length` ms, on a tween of `target`. */
function play(ctx: BoardDrawContext, target: object, at: number, length: number, apply: (ms: number) => void): void {
  const from = Math.max(0, at);
  if (from >= length) return;
  apply(from);
  const tween = ctx.scene.tweens.add({
    targets: target,
    struckMs: { from, to: length },
    duration: length - from,
    delay: Math.max(0, -at),
    onUpdate: (_tween: unknown, _target: unknown, _key: unknown, ms: number) => apply(ms),
  });
  ctx.motion.loose.keep(tween, () => apply(length));
}

/** Shakes what was drawn since `firstDrawn` as `id`'s card takes a hit. False when it takes none. */
export function shakeStruck(ctx: BoardDrawContext, id: InstanceId, firstDrawn: number): boolean {
  const at = ctx.looseCards ? ctx.motion.struckAt(id) : null;
  if (at === null) return false;
  const { scene } = ctx;
  const drawn = scene.children.list.slice(firstDrawn);
  if (drawn.length === 0) return true;
  const box = scene.add.container(0, 0, [...drawn]);
  const phone = isPhoneBar(ctx.formFactor);
  play(ctx, box, at, STRUCK_SHAKE_MS, (ms) => box.setX(struckShakeX(ms, phone)));
  return true;
}

/** Flashes `id`'s card, lying at `rect`, white as it takes a hit. */
export function flashStruck(ctx: BoardDrawContext, id: InstanceId, rect: Rect): void {
  const at = ctx.looseCards ? ctx.motion.struckAt(id) : null;
  if (at === null || at >= STRUCK_FLASH_MS) return;
  const flash = struckFlash(ctx.scene, rect);
  tagGlow(flash);
  play(ctx, flash, at, STRUCK_FLASH_MS, (ms) => flash.setAlpha(struckFlashAlpha(ms)));
}

/** A hit on a card under a stack's top one shows on the stack, drawn since `firstDrawn` at `rect`. */
export function strikeStack(
  ctx: BoardDrawContext,
  front: InstanceId,
  under: readonly InstanceId[],
  rect: Rect,
  firstDrawn: number,
): void {
  if (!ctx.looseCards || ctx.motion.struckAt(front) !== null) return;
  const covered = under.find((id) => ctx.motion.struckAt(id) !== null);
  if (covered === undefined) return;
  shakeStruck(ctx, covered, firstDrawn);
  flashStruck(ctx, covered, rect);
}
