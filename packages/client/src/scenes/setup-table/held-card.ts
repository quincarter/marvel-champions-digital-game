/**
 * A card of the hand held large on a table of loose cards, and the panel under it: what the mulligan draws, and what
 * any other pick from the hand draws the same way (`held-hand.ts`).
 */

import type Phaser from "phaser";
import { drawArt, type CardArt } from "../../art/card-art.js";
import type { ArtSource } from "../../art/art-source.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { paintCardPanel } from "../../ui/card-frame.js";
import { addPressShield } from "../../ui/press-shield.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import { drawSwapStamp } from "./mulligan-box.js";

/** An inner width where the longest tag no longer fits beside a margin. */
const NARROW = 72;

/**
 * `tag` names what becomes of a picked card, or why one cannot be picked, in words, so no state rests on color; null
 * for a card at rest.
 */
export function drawHeldCard(
  scene: Phaser.Scene,
  art: CardArt,
  slot: Rect,
  card: { readonly art: ArtSource | null; readonly name: string },
  tag: string | null,
  state: "picked" | "blocked" = "picked",
): void {
  const picked = tag !== null && state === "picked";
  const g = scene.add.graphics();
  paintCardPanel(g, slot, picked ? "selected" : "rest");
  const inner: Rect = { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 6 };
  const drawn = drawArt(scene, art.request(scene, card.art), inner, { fit: "contain" });
  if (!drawn) {
    scene.add
      .text(
        inner.x + inner.width / 2,
        inner.y + inner.height / 2,
        card.name,
        textStyle(typeRole.rowTitle, surface.ink.hex),
      )
      .setOrigin(0.5)
      .setWordWrapWidth(inner.width - 8)
      .setMaxLines(3);
  }
  if (tag === null) return;
  // The dim wash: this card leaves the hand, so its art reads as already half-gone.
  // One that cannot be picked is greyed out further, its word on an ink band rather than a red one.
  const wash = picked ? 0.55 : 0.72;
  scene.add.graphics().fillStyle(surface.ink.hex, wash).fillRect(inner.x, inner.y, inner.width, inner.height);
  // A small phone's narrowest card gives the word its whole width.
  const width = Math.min(inner.width < NARROW ? inner.width : inner.width - 8, 96);
  const height = 20;
  const band: Rect = { x: inner.x + (inner.width - width) / 2, y: inner.y + inner.height - height - 6, width, height };
  const ribbon = scene.add.graphics().fillStyle(picked ? accent.heroRed.hex : surface.ink.hex, 1);
  ribbon.fillRect(band.x, band.y, band.width, band.height);
  if (!picked) ribbon.lineStyle(1, surface.paper.hex, 1).strokeRect(band.x, band.y, band.width, band.height);
  const words = scene.add
    .text(band.x + band.width / 2, band.y + band.height / 2, tag, textStyle(typeRole.label, surface.paper.hex))
    .setOrigin(0.5);
  if (words.width > band.width - 6) words.setLetterSpacing(0);
  fitText(words, band.width - 6, typeRole.label.size);
}

/**
 * A card of the opening hand on a table of loose cards: framed in yellow as the hand is, and once picked dimmed, framed
 * in red and stamped with `stamp`.
 */
export function drawHandCard(
  scene: Phaser.Scene,
  art: CardArt,
  slot: Rect,
  card: { readonly art: ArtSource | null; readonly name: string },
  stamp: string | null,
): void {
  drawHeldCard(scene, art, slot, card, null);
  if (stamp !== null) return drawSwapStamp(scene, slot, stamp);
  scene.add.graphics().lineStyle(3, signal.caution.hex, 1).strokeRect(slot.x, slot.y, slot.width, slot.height);
}

/** The ink panel under a hand held large; a press on its words reaches no card below. */
export function drawHeldPanel(scene: Phaser.Scene, rect: Rect): void {
  addPressShield(scene, rect);
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 0.96).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.lineStyle(3, signal.caution.hex, 1).strokeRect(rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3);
}
