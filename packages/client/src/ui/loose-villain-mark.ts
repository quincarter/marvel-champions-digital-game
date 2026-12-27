/** A gold ring on a card of the table that is an answer of the step panel (#659), with what the answer does. */
import type { InstanceId } from "@mc/engine";
import type Phaser from "phaser";
import { signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { textStyle } from "./theme.js";

export interface VillainCardMark {
  readonly instanceId: InstanceId;
  /** One or two lines. */
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}

/** Where a mark goes on a character that is a whole side of the table: along its slant, clear of its name and health. */
export interface SideMarkPlace {
  readonly shape: readonly { readonly x: number; readonly y: number }[];
  /** The label's middle and its foot: just over what is written on the side. */
  readonly labelX: number;
  readonly labelFoot: number;
}

/** Returns what it drew, so a scrolled row can take it off again. */
export function drawTableMark(
  scene: Phaser.Scene,
  rect: Rect,
  label: string,
  selected: boolean,
  side: SideMarkPlace | null = null,
): Phaser.GameObjects.GameObject[] {
  const ring = scene.add.graphics();
  ring.lineStyle(selected ? 5 : 3, signal.caution.hex, 1);
  if (side) ring.strokePoints(side.shape as unknown as Phaser.Math.Vector2[], true, true);
  else ring.strokeRect(rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6);
  const ground = scene.add.graphics();
  const words = scene.add
    .text(
      side?.labelX ?? rect.x + rect.width / 2,
      side?.labelFoot ?? rect.y + rect.height - 4,
      label,
      textStyle(typeRole.label, surface.ink.hex),
    )
    .setOrigin(0.5, 1)
    .setAlign("center")
    // Wrapped to the card: shrunk or run over its neighbors, it could not be read.
    .setWordWrapWidth(rect.width + 8);
  ground
    .fillStyle(signal.caution.hex, 1)
    .fillRect(
      words.x - words.displayWidth / 2 - 6,
      words.y - words.displayHeight - 3,
      words.displayWidth + 12,
      words.displayHeight + 6,
    );
  return [ring, ground, words];
}
