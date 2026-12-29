/** Why a pressed hand card cannot be played, in the corner, and the card's hop (`view/card-refusal.ts`). */
import type Phaser from "phaser";
import { t } from "../../i18n/translate.js";
import { signal, surface, typeRole } from "../../tokens.js";
import { label, McButton } from "../../ui/widgets.js";
import { hopOffset, REFUSAL, refusalNoteRect } from "../../view/card-refusal.js";
import type { BoardLayout, Rect } from "../../view/layout.js";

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

/** At the foot, above the controls (`refusalNoteRect`). Press Close, or it goes by itself. */
export function drawRefusalNote(
  scene: Phaser.Scene,
  layout: BoardLayout,
  note: { readonly name: string; readonly words: string },
  /** The hand's cards as drawn: the box stands clear of them. */
  hand: readonly Rect[],
  close: () => void,
  /** Takes it all off the table, with no need of the table being drawn again under a press. */
): () => void {
  const { width } = refusalNoteRect(layout, 0);
  const textWidth = width - PAD * 3 - CLOSE.width;
  const name = label(scene, 0, 0, note.name, typeRole.rowTitle, surface.inkOnHue.hex, 1);
  const words = label(scene, 0, 0, note.words, typeRole.body, surface.inkOnHue.hex, 1);
  name.setWordWrapWidth(textWidth);
  words.setWordWrapWidth(textWidth);
  const height = Math.max(CLOSE.height, name.height + words.height + 2) + PAD * 2;
  const { x, y } = refusalNoteRect(layout, height, hand);
  const plate = scene.add.graphics().setDepth(DEPTH);
  plate.fillStyle(signal.caution.hex, 1).fillRect(x, y, width, height);
  plate.lineStyle(2, surface.ink.hex, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
  // Presses on the box go no further.
  const blocker = scene.add.zone(x, y, width, height).setOrigin(0, 0).setDepth(DEPTH).setInteractive();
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
  return () => {
    for (const object of [plate, blocker, name, words]) object.destroy();
    button.container.destroy(true);
  };
}
