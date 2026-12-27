/**
 * The gold ring round the tag of the teammate whose turn it is, online. When the turn passes to them the tag grows and
 * settles in 480 ms, biggest at 170; under reduced motion the ring only fades in.
 */

import type Phaser from "phaser";
import { appSession } from "../../../session.js";
import { signal } from "../../../tokens.js";
import type { Rect } from "../../../view/layout.js";
import type { Point } from "../../../view/side-panel-layout.js";

const PASS_MS = 480;
const PEAK_MS = 170;
const GROWN = 1.14;

const passed = new WeakMap<Phaser.Scene, { player: string | null; since: number }>();

/** Milliseconds since the turn passed to `player`, counted from the first draw that says so. */
function sincePass(scene: Phaser.Scene, player: string | null): number {
  let state = passed.get(scene);
  if (!state) {
    state = { player: null, since: 0 };
    passed.set(scene, state);
    scene.events.once("shutdown", () => passed.delete(scene));
  }
  if (state.player !== player) {
    state.player = player;
    state.since = scene.time.now;
  }
  return scene.time.now - state.since;
}

/**
 * The ring where the hero is a whole side of the table: along the side's own slanted edge, drawn inside it since the
 * side runs to the edge of the screen, and just under its foot, where the powers' names stand. It fades in; a side that grew would cover the field.
 */
export function drawTurnOutline(scene: Phaser.Scene, side: readonly Point[], player: string | null): void {
  const elapsed = sincePass(scene, player);
  const cx = side.reduce((sum, at) => sum + at.x, 0) / side.length;
  const cy = side.reduce((sum, at) => sum + at.y, 0) / side.length;
  const inside = side.map(({ x, y }) => ({ x: x + 3 * Math.sign(cx - x), y: y < cy ? y + 3 : y + 2 }));
  const ring = scene.add.graphics();
  ring.lineStyle(4, signal.caution.hex, 1).strokePoints(inside as unknown as Phaser.Math.Vector2[], true, true);
  if (elapsed >= PASS_MS) return;
  ring.setAlpha(elapsed / PASS_MS);
  scene.tweens.add({ targets: ring, alpha: 1, duration: PASS_MS - elapsed });
}

/** `tag` null: nobody's tag has the turn now, so the next pass plays again. `from` indexes the tag's first object. */
export function drawTurnRing(scene: Phaser.Scene, tag: Rect | null, player: string | null, from: number): void {
  const elapsed = sincePass(scene, player);
  if (!tag) return;
  const ring = scene.add.graphics();
  ring.lineStyle(3, signal.caution.hex, 1).strokeRoundedRect(tag.x - 3, tag.y - 3, tag.width + 6, tag.height + 6, 8);
  if (elapsed >= PASS_MS) return;
  if (appSession().settings.reducedMotion) {
    ring.setAlpha(elapsed / PASS_MS);
    scene.tweens.add({ targets: ring, alpha: 1, duration: PASS_MS - elapsed });
    return;
  }
  // Only what is drawn grows: the press areas stay where the tag rests.
  const drawn = scene.children.list.slice(from).filter((object) => object.type !== "Zone");
  const cx = tag.x + tag.width / 2;
  const cy = tag.y + tag.height / 2;
  for (const object of drawn as (Phaser.GameObjects.GameObject & { x: number; y: number })[]) {
    object.x -= cx;
    object.y -= cy;
  }
  const grow = scene.add.container(cx, cy, drawn);
  const size = (at: number): number =>
    at < PEAK_MS ? 1 + (GROWN - 1) * (at / PEAK_MS) : GROWN - (GROWN - 1) * ((at - PEAK_MS) / (PASS_MS - PEAK_MS));
  grow.setScale(size(elapsed));
  const clock = { at: elapsed };
  scene.tweens.add({
    targets: clock,
    at: PASS_MS,
    duration: PASS_MS - elapsed,
    onUpdate: () => grow.active && grow.setScale(size(clock.at)),
  });
}
