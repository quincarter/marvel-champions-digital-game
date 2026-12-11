/**
 * The two notes a defend option can carry (#1424), drawn the same on the docked defend panel and the full sheet:
 *
 * - the tag on "No defense" ("Backflip in hand"): a green square and the words, as a "prevents" note on a tile is, so
 *   the colour is never all of it;
 * - the reminders on "You defend": a small heading and one line per interrupt or response the player holds for this
 *   hero defending, "Card: what it does", as many as the room allows.
 *
 * Both are words only (no card face), so the card hover popover has nothing to open here.
 */
import type Phaser from "phaser";
import { t } from "../i18n/translate.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import { textStyle } from "./theme.js";
import { fitText } from "./widgets.js";

/** The marker and its words, left to right from `x`; the first object's height is the line's. Fitted to `width`. */
export function drawDefendTag(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  words: string,
  size: number,
): Phaser.GameObjects.Text[] {
  const style = { ...typeRole.label, size };
  const marker = scene.add.text(x, y, "■", textStyle(style, signal.heal.hex));
  const text = scene.add.text(x + marker.width + 5, y, words.toUpperCase(), textStyle(style, surface.ink.hex));
  fitText(text, Math.max(1, width - marker.width - 5), size);
  return [marker, text];
}

/**
 * The reminders as a heading and wrapped lines down to `bottom`: each line keeps the first words of its card, a
 * line that does not fit the room left is dropped whole rather than cut mid-sentence. Returns the y below the last.
 */
export function drawDefendReminders(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  bottom: number,
  reminders: readonly string[],
  size = 11,
): number {
  const heading = scene.add.text(
    x,
    y,
    t("combat.windows").toUpperCase(),
    textStyle({ ...typeRole.label, size: size - 1 }, surface.ink.hex, ink.label),
  );
  let at = y + heading.height + 2;
  const lineHeight = size + 4;
  for (const reminder of reminders) {
    const room = Math.floor((bottom - at) / lineHeight);
    if (room < 1) break;
    const line = scene.add
      .text(x, at, `• ${reminder}`, textStyle({ ...typeRole.body, size }, surface.ink.hex, ink.secondary))
      .setWordWrapWidth(width)
      .setMaxLines(Math.min(room, 3));
    at += line.height + 2;
  }
  return at;
}
