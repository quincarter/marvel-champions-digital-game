/** Why a pressed hand card cannot be played, in the corner, and the card's hop (`view/card-refusal.ts`). */
import type Phaser from "phaser";
import { t } from "../../i18n/translate.js";
import { signal, surface, typeRole } from "../../tokens.js";
import { label, McButton } from "../../ui/widgets.js";
import { hopOffset, REFUSAL } from "../../view/card-refusal.js";
import type { BoardLayout } from "../../view/layout.js";

const DEPTH = 950;
const PAD = 10;
const CLOSE = { width: 76, height: 44 } as const;

/** Everything drawn since `from` hops, from `elapsedMs` into the hop: a tap zone stays where it is pressed. */
export function hopCard(scene: Phaser.Scene, from: number, elapsedMs: number): void {
  if (elapsedMs >= REFUSAL.hopMs) return;
  const drawn = scene.children.list
    .slice(from)
    .filter((object) => object.type !== "Zone") as (Phaser.GameObjects.GameObject & { y: number })[];
  let last = 0;
  // Moved by the difference each time, so a fan that re-parents the card keeps it where it stands.
  const at = (ms: number): void => {
    const offset = hopOffset(ms);
    for (const object of drawn) if (object.active) object.y += offset - last;
    last = offset;
  };
  at(elapsedMs);
  scene.tweens.addCounter({
    from: elapsedMs,
    to: REFUSAL.hopMs,
    duration: REFUSAL.hopMs - elapsedMs,
    onUpdate: (tween) => at(tween.getValue() ?? REFUSAL.hopMs),
    onComplete: () => at(REFUSAL.hopMs),
  });
}

/** Over the hand on a small screen, else in the bottom right corner. Press Close, or it goes by itself. */
export function drawRefusalNote(
  scene: Phaser.Scene,
  { viewport, zones, smallScreen }: BoardLayout,
  note: { readonly name: string; readonly words: string },
  close: () => void,
): void {
  const width = smallScreen ? viewport.width - 16 : Math.min(420, viewport.width * 0.36);
  const textWidth = width - PAD * 3 - CLOSE.width;
  const name = label(scene, 0, 0, note.name, typeRole.rowTitle, surface.inkOnHue.hex, 1);
  const words = label(scene, 0, 0, note.words, typeRole.body, surface.inkOnHue.hex, 1);
  name.setWordWrapWidth(textWidth);
  words.setWordWrapWidth(textWidth);
  const height = Math.max(CLOSE.height, name.height + words.height + 2) + PAD * 2;
  const x = smallScreen ? viewport.x + 8 : viewport.x + viewport.width - width - 12;
  const y = smallScreen ? zones.hand.y - height - 4 : viewport.y + viewport.height - height - 12;
  const plate = scene.add.graphics().setDepth(DEPTH);
  plate.fillStyle(signal.caution.hex, 1).fillRect(x, y, width, height);
  plate.lineStyle(2, surface.ink.hex, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
  // Presses on the box go no further.
  scene.add.zone(x, y, width, height).setOrigin(0, 0).setDepth(DEPTH).setInteractive();
  name.setPosition(x + PAD, y + PAD).setDepth(DEPTH + 1);
  words.setPosition(x + PAD, y + PAD + name.height + 2).setDepth(DEPTH + 1);
  const button = new McButton(scene, {
    kind: "secondary",
    label: t("board.refusal.close"),
    type: typeRole.label,
    rect: { x: x + width - PAD - CLOSE.width, y: y + (height - CLOSE.height) / 2, ...CLOSE },
    onClick: close,
  });
  button.container.setDepth(DEPTH + 1);
  button.pressZone.setDepth(DEPTH + 2);
}
