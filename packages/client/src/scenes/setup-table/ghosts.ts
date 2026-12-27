/** A card on the move while the table is set: its picture (or its name on a blank card), drawn once and then posed. */

import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import { drawArt, type CardArt } from "../../art/card-art.js";
import { surface, typeRole } from "../../tokens.js";
import { fillCardShape, strokeCardShape } from "../../ui/card-frame.js";
import { textStyle } from "../../ui/theme.js";
import type { Pose } from "../../view/setup-timeline.js";

export interface Ghost {
  readonly box: Phaser.GameObjects.Container;
  /** Poses the card, or hides it. */
  place(pose: Pose | null, faceUp?: boolean): void;
}

export function makeGhost(
  scene: Phaser.Scene,
  art: CardArt,
  size: { readonly width: number; readonly height: number },
  card: { readonly art: ArtSource | null; readonly name: string },
  back: ArtSource | null = null,
): Ghost {
  const rect = { x: -size.width / 2, y: -size.height / 2, width: size.width, height: size.height };
  const face: Phaser.GameObjects.GameObject[] = [];
  const blank = scene.add.graphics();
  fillCardShape(blank.fillStyle(surface.parchment.hex, 1), rect);
  face.push(blank);
  const picture = drawArt(scene, art.request(scene, card.art), rect, { fit: "contain" });
  if (picture) face.push(picture);
  else
    face.push(
      scene.add
        .text(0, 0, card.name, textStyle(typeRole.rowTitle, surface.ink.hex))
        .setOrigin(0.5)
        .setAlign("center")
        .setWordWrapWidth(size.width - 10),
    );
  const behind = back ? drawArt(scene, art.request(scene, back), rect, { fit: "cover" }) : null;
  const edge = scene.add.graphics();
  strokeCardShape(edge.lineStyle(3, surface.ink.hex, 1), rect);
  const box = scene.add.container(0, 0, [...face, ...(behind ? [behind] : []), edge]).setVisible(false);
  return {
    box,
    place(pose, faceUp = true) {
      if (!box.active) return;
      box.setVisible(pose !== null);
      if (!pose) return;
      box.setPosition(pose.x, pose.y).setScale(pose.scaleX, pose.scaleY).setAngle(pose.angle).setAlpha(pose.alpha);
      behind?.setVisible(!faceUp);
    },
  };
}
