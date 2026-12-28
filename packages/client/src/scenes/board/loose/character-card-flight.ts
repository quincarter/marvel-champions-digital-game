import type Phaser from "phaser";
import { surface } from "../../../tokens.js";
import { fillCardShape } from "../../../ui/card-frame.js";
import { setMask } from "../../../ui/rex.js";
import type { CardSpot } from "../../../view/character-card.js";

/** A character's card on its way out and back: a copy seen only past its side, and one seen anywhere. */
export interface CardFlight {
  /** `under`: still coming out from under its side, or going back. `angle` in degrees. */
  place(
    at: { readonly x: number; readonly y: number },
    scale: number,
    visible: boolean,
    under?: boolean,
    angle?: number,
  ): void;
}

export function characterCardFlight(
  scene: Phaser.Scene,
  spot: CardSpot,
  make: () => Phaser.GameObjects.Container,
  add: <T extends Phaser.GameObjects.GameObject>(object: T) => T,
): CardFlight {
  // Its place stands dark while it is away: all of a shown card's, the edge of a tucked one's.
  const slot = add(scene.add.graphics().setDepth(900));
  fillCardShape(slot.fillStyle(surface.ink.hex, 0.72), spot.edge ?? spot.rest);
  let under: Phaser.GameObjects.Container | null = null;
  if (spot.beyond) {
    const mask = add(scene.make.graphics({}, false));
    mask.fillStyle(0xffffff).fillPoints([...spot.beyond] as Phaser.Math.Vector2[], true);
    under = make();
    setMask(under, mask, "world");
  }
  const card = make();
  return {
    place(at, scale, visible, sliding = false, angle = 0) {
      slot.setVisible(visible);
      const masked = sliding && under !== null;
      under?.setVisible(visible && masked).setPosition(at.x, at.y);
      card
        .setVisible(visible && !masked)
        .setPosition(at.x, at.y)
        .setScale(scale)
        .setAngle(angle);
    },
  };
}
