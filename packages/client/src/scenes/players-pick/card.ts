/** A player's hero card as the question about players holds it: the card, and once picked its gold edge and stamp. */

import type Phaser from "phaser";
import type { CardArt } from "../../art/card-art.js";
import type { ArtSource } from "../../art/art-source.js";
import { signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import type { Rect } from "../../view/layout.js";
import { drawHeldCard } from "../setup-table/held-card.js";

export interface PlayerCardFace {
  readonly art: ArtSource | null;
  readonly name: string;
  /** What is stamped on it: its place in the order, or the check of a single pick. Null while it is not picked. */
  readonly stamp: string | null;
}

export interface DrawnPlayerCard {
  /** Everything of the card, drawn at `rect`: moved and scaled as one. */
  readonly box: Phaser.GameObjects.Container;
  readonly stamp: Phaser.GameObjects.Container | null;
}

const EDGE = 4;

export function drawPlayerCard(scene: Phaser.Scene, art: CardArt, rect: Rect, face: PlayerCardFace): DrawnPlayerCard {
  const start = scene.children.list.length;
  drawHeldCard(scene, art, rect, face, null);
  if (face.stamp === null) return { box: scene.add.container(0, 0, scene.children.list.slice(start)), stamp: null };
  scene.add
    .graphics()
    .lineStyle(EDGE, signal.caution.hex, 1)
    .strokeRect(rect.x - EDGE / 2, rect.y - EDGE / 2, rect.width + EDGE, rect.height + EDGE);
  const radius = Math.max(15, Math.min(30, Math.round(rect.width * 0.17)));
  const spikes = 12;
  const points = Array.from({ length: spikes * 2 }, (_, index) => {
    const reach = index % 2 === 0 ? radius : radius * 0.76;
    const angle = (Math.PI * index) / spikes;
    return { x: Math.sin(angle) * reach, y: -Math.cos(angle) * reach };
  });
  const burst = scene.add.graphics();
  burst.fillStyle(signal.caution.hex, 1).fillPoints(points as never, true);
  burst.lineStyle(2, surface.ink.hex, 1).strokePoints(points as never, true, true);
  const words = scene.add
    .text(0, 0, face.stamp, textStyle({ ...typeRole.villainTitle, size: Math.round(radius) }, surface.ink.hex))
    .setOrigin(0.5);
  const stamp = scene.add.container(rect.x + rect.width - radius * 0.7, rect.y + radius * 0.7, [burst, words]);
  return { box: scene.add.container(0, 0, scene.children.list.slice(start)), stamp };
}
