/**
 * What the boost card spotlight (`ui/boost-spotlight.ts`) and the encounter card spotlight (`ui/encounter-spotlight.ts`)
 * share: one side of a spotlit card, drawn about the card's centre (`local` is its rect there), its scan, or its name on
 * a blank while the scan has not arrived, in a paper frame; and the Inspect button under it.
 */
import type Phaser from "phaser";
import type { ArtSource } from "../art/art-source.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { t } from "../i18n/translate.js";
import { border, hit, ink, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { textStyle } from "./theme.js";
import { fillCardShape } from "./card-frame.js";
import { McButton } from "./widgets.js";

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

/** The spotlight's Inspect button (a Discord request from Andr.maks): its size, on the ink plate under the card. */
export const SPOTLIGHT_INSPECT_WIDTH = 132;
export const SPOTLIGHT_INSPECT_HEIGHT = hit.target;
/** The room the button takes under the plate's last line: its gap above, the button, and the plate's bottom margin. */
export const SPOTLIGHT_INSPECT_ROOM = 8 + SPOTLIGHT_INSPECT_HEIGHT;

/**
 * The Inspect button under a spotlit card, centred on `cx` with its top at `top`: a press opens the card's Inspect
 * sheet (`onInspect`). It works only while `inspectable()` says the face is up and still there, as the scene's pose
 * shows and hides it.
 */
export function drawSpotlightInspect(
  scene: Phaser.Scene,
  cx: number,
  top: number,
  inspectable: () => boolean,
  onInspect: () => void,
): McButton {
  return new McButton(scene, {
    kind: "onInk",
    label: t("villain.spotlight.inspect"),
    type: typeRole.label,
    rect: {
      x: cx - SPOTLIGHT_INSPECT_WIDTH / 2,
      y: top,
      width: SPOTLIGHT_INSPECT_WIDTH,
      height: SPOTLIGHT_INSPECT_HEIGHT,
    },
    onClick: () => {
      if (inspectable()) onInspect();
    },
  });
}
