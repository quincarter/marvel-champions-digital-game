/**
 * A phone's story line on a table of loose cards, as designed: the speaker's face, and beside it a bubble across the
 * title bar with the whole line in it, its name on a small plate and, for a line with a rule note, the "What it means"
 * chip that opens it. Over no card and no control: it stands left of the bar's own buttons.
 */
import type Phaser from "phaser";
import { t } from "../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { popAt } from "../view/story-bubble-model.js";
import { speechBubble } from "./campaign-chrome.js";
import { DEPTH, drawPortrait, type DrawnStoryBubble, type StoryStripInput } from "./story-bubble.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

const FACE = 38;
const GAP = 12;
const PAD = { x: 9, y: 3 };
/** The bubble may stand this tall, a little past the bar onto the table's margin. */
export const TALK_HEIGHT = 48;
/** Type sizes, tried in turn until the whole line stands in the bubble. */
const SIZES = [14, 13, 12, 11] as const;

/** A small plate with a word on it, hanging on the bubble's foot; `right` sets which end `x` is. */
function chip(
  scene: Phaser.Scene,
  x: number,
  y: number,
  word: string,
  colors: { readonly fill: number; readonly ink: number },
  right: boolean,
): Phaser.GameObjects.GameObject[] {
  const text = scene.add.text(0, y, word, textStyle(typeRole.label, colors.ink)).setOrigin(0, 0.5);
  const width = text.width + 12;
  const left = right ? x - width : x;
  const box = scene.add.graphics();
  box.fillStyle(colors.fill, 1).fillRoundedRect(left, y - 8, width, 16, 8);
  box.lineStyle(1.5, surface.ink.hex, 1).strokeRoundedRect(left, y - 8, width, 16, 8);
  text.setX(left + 6);
  scene.children.bringToTop(text);
  return [box, text];
}

export function drawPhoneTalk(scene: Phaser.Scene, input: StoryStripInput): DrawnStoryBubble {
  const { line, rect } = input;
  const narrator = line.speaker === null;
  const said = !input.onOpen && line.meaning ? `${line.text} (${line.meaning})` : line.text;
  const middle = rect.y + rect.height / 2;
  const x = rect.x + (narrator ? 0 : FACE + GAP);
  const width = rect.x + rect.width - x;
  const options = (size: number) => ({
    size,
    pad: PAD,
    ...(narrator ? {} : { pointAt: { x: x - GAP + 2, y: middle } }),
  });

  let size: number = SIZES[0];
  let made = speechBubble(scene, 0, 0, width, said, options(size));
  for (const next of SIZES.slice(1)) {
    if (made.rect.height <= rect.height) break;
    for (const object of made.objects) object.destroy();
    size = next;
    made = speechBubble(scene, 0, 0, width, said, options(size));
  }
  const height = made.rect.height;
  for (const object of made.objects) object.destroy();
  // A line too long for the bar even at the smallest size grows down from its top, never off the screen.
  const top = Math.max(rect.y, Math.round(middle - height / 2));
  const bubble = speechBubble(scene, x, top, width, said, options(size));
  const objects = [...bubble.objects];

  let portrait: Rect | null = null;
  if (!narrator) {
    portrait = { x: rect.x, y: middle - FACE / 2, width: FACE, height: FACE };
    objects.push(...drawPortrait(scene, input, portrait));
  }
  // The plates hang under the words, never on them.
  const foot = top + height + 4;
  if (line.speaker)
    objects.push(
      ...chip(
        scene,
        x + 6,
        foot,
        line.speaker.name.toUpperCase(),
        { fill: surface.card.hex, ink: accent.heroRed.hex },
        false,
      ),
    );
  if (input.onOpen && line.note)
    objects.push(
      ...chip(
        scene,
        x + width - 4,
        foot,
        t("story.meaning"),
        { fill: signal.caution.hex, ink: surface.inkOnHue.hex },
        true,
      ),
    );

  // Pops from the face.
  const pivot = { x: rect.x + FACE / 2, y: middle };
  for (const object of objects) scene.children.remove(object);
  const inner = scene.add.container(-pivot.x, -pivot.y, objects);
  const popping = scene.add.container(pivot.x, pivot.y, [inner]).setDepth(DEPTH);
  // The press takes in all that is drawn: the plates hang below the bar, and a press on one opens the line.
  const drawnFoot = line.speaker || (input.onOpen && line.note) ? foot + 8 : top + height;
  const hit: Rect = { ...input.hitRect, height: Math.max(input.hitRect.height, drawnFoot - input.hitRect.y) };
  if (input.onOpen) {
    const zone = scene.add
      .zone(hit.x, hit.y, hit.width, hit.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    onTap(zone, input.onOpen, `story-strip:${line.id}`);
  }

  return {
    pop: (elapsed) => {
      const { scale, alpha } = popAt(elapsed);
      popping.setScale(scale).setAlpha(alpha);
    },
    bounds: hit,
    width: rect.width,
    rects: input.onOpen ? [hit] : [],
    parts: [input.rect],
    strip: true,
    ...(portrait ? { portrait } : {}),
  };
}
