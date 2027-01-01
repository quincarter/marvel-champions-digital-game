/**
 * A deck being shuffled on a table of loose cards: it splits into two packets that fall back together card by card,
 * drawn in backs over its pile. The poses are pure; `drawShuffle` plays them from any moment, so a table drawn again
 * midway carries on.
 */
import type Phaser from "phaser";
import { cardArt, drawArt } from "../../../art/card-art.js";
import type { ArtSource } from "../../../art/art-source.js";
import type { Rect } from "../../../view/layout.js";
import { lerp } from "../../../view/motion-math.js";

const BACKS = 8;
const SPLIT_MS = 200;
const FALL_GAP_MS = 55;
const FALL_MS = 190;
export const SHUFFLE_MS = SPLIT_MS + (BACKS - 1) * FALL_GAP_MS + FALL_MS;

const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const within = (ms: number, start: number, length: number): number => Math.min(1, Math.max(0, (ms - start) / length));

/** Where back `index` is `ms` into the shuffle: shares of the card's width and height from the pile, and its turn. */
export function shuffledBackAt(index: number, ms: number): { dx: number; dy: number; angle: number } {
  const side = index % 2 === 0 ? -1 : 1;
  const out = ease(within(ms, 0, SPLIT_MS));
  const back = ease(within(ms, SPLIT_MS + index * FALL_GAP_MS, FALL_MS));
  const away = lerp(out, 0, back);
  return { dx: side * 0.58 * away, dy: -0.12 * Math.sin(Math.PI * back), angle: side * 9 * away };
}

/** Plays the shuffle over `pile`, `elapsedMs` into it (negative: that long before it). */
export function drawShuffle(scene: Phaser.Scene, pile: Rect, back: ArtSource, elapsedMs: number, depth: number): void {
  const key = cardArt(scene).request(scene, back);
  if (!key) return;
  const { width, height } = pile;
  const middle = { x: pile.x + width / 2, y: pile.y + height / 2 };
  const cards = Array.from({ length: BACKS }, () => {
    const card = drawArt(scene, key, { x: -width / 2, y: -height / 2, width, height }, { fit: "cover" });
    return scene.add.container(middle.x, middle.y, card ? [card] : []).setDepth(depth);
  });
  const pose = (ms: number): void =>
    cards.forEach((card, index) => {
      if (!card.active) return;
      const at = shuffledBackAt(index, ms);
      card.setPosition(middle.x + at.dx * width, middle.y + at.dy * height).setAngle(at.angle);
    });
  const from = Math.max(0, elapsedMs);
  const waits = Math.max(0, -elapsedMs);
  pose(from);
  for (const card of cards) card.setVisible(waits === 0);
  scene.tweens.add({
    targets: { ms: from },
    ms: SHUFFLE_MS,
    duration: SHUFFLE_MS - from,
    delay: waits,
    onStart: () => cards.forEach((card) => card.active && card.setVisible(true)),
    onUpdate: (_tween: unknown, at: { ms: number }) => pose(at.ms),
    onComplete: () => cards.forEach((card) => card.destroy()),
  });
}
