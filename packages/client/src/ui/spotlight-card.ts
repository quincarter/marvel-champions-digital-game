/**
 * One side of a spotlit card, drawn about the card's centre (`local` is its rect there): its scan, or its name on a
 * blank while the scan has not arrived, in a paper frame. Shared by the boost card spotlight (`ui/boost-spotlight.ts`)
 * and the encounter card spotlight (`ui/encounter-spotlight.ts`).
 */
import type Phaser from "phaser";
import type { ArtSource } from "../art/art-source.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { border, ink, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { textStyle } from "./theme.js";
import { fillCardShape } from "./card-frame.js";

export function drawSpotlightCardSide(
  scene: Phaser.Scene,
  local: Rect,
  art: ArtSource | null,
  name: string,
): Phaser.GameObjects.Container {
  const ground = scene.add.graphics();
  fillCardShape(ground.fillStyle(signal.spent.hex, 1), local);
  const objects: Phaser.GameObjects.GameObject[] = [ground];
  const image = art ? drawArt(scene, cardArt(scene).request(scene, art), local) : null;
  if (image) objects.push(image);
  else
    objects.push(
      scene.add
        .text(0, 0, name, textStyle({ ...typeRole.rowTitle, size: 15 }, surface.paper.hex, ink.secondary))
        .setOrigin(0.5)
        .setAlign("center")
        .setWordWrapWidth(local.width - 16),
    );
  const frame = scene.add.graphics();
  frame.lineStyle(border.object, surface.paper.hex, 1).strokeRect(local.x, local.y, local.width, local.height);
  objects.push(frame);
  return scene.add.container(0, 0, objects);
}
