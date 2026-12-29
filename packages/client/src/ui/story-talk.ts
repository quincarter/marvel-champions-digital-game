/**
 * A phone's story line across the title bar, as designed: the speaker's face, and beside it a bubble with the name at
 * the head of the line and, for a line with a rule note, the "What it means" plate on its lower corner. A line that
 * opens keeps to the bar, two rows at most, cut where the whole of it is a press away. A remark takes no press, so it
 * is never cut: it grows downward instead.
 */
import type Phaser from "phaser";
import { t } from "../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { popAt } from "../view/story-bubble-model.js";
import { speechBubble } from "./campaign-chrome.js";
import { DEPTH, drawPortrait, type DrawnStoryBubble, type StoryStripInput } from "./story-bubble.js";
import { CHIP_HEIGHT, CHIP_LAP, cutToFit, plate } from "./story-fit.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

const FACE = 38;
const GAP = 12;
const PAD = { x: 9, y: CHIP_LAP };
/** The bubble of a line that opens stands no taller than this. */
export const TALK_HEIGHT = 48;
/** Type sizes, tried in turn until the whole line stands in the bubble. */
const SIZES = [14, 13, 12, 11] as const;
const NBSP = "\u00a0";

export function drawPhoneTalk(scene: Phaser.Scene, input: StoryStripInput): DrawnStoryBubble {
  const { line, rect } = input;
  const narrator = line.speaker === null;
  const said = !input.onOpen && line.meaning ? `${line.text} (${line.meaning})` : line.text;
  const x = rect.x + (narrator ? 0 : FACE + GAP);
  const width = rect.x + rect.width - x;
  const middle = rect.y + rect.height / 2;

  // The name heads the first row in its own color: room is left for it in the words.
  const name = line.speaker
    ? scene.add.text(0, 0, line.speaker.name.toUpperCase(), textStyle(typeRole.label, accent.heroRed.hex))
    : null;
  const lead = (size: number): string => {
    if (!name) return "";
    const probe = scene.add.text(0, 0, NBSP.repeat(20), textStyle({ ...typeRole.emphasis, size }, surface.ink.hex));
    const space = probe.width / 20;
    probe.destroy();
    return `${NBSP.repeat(Math.ceil((name.width + 4) / space))} `;
  };
  const make = (text: string, size: number, top: number) =>
    speechBubble(scene, x, top, width, lead(size) + text, {
      size,
      pad: PAD,
      ...(narrator ? {} : { pointAt: { x: x - GAP + 2, y: middle } }),
    });
  const heightOf = (text: string, size: number): number => {
    const made = make(text, size, 0);
    for (const object of made.objects) object.destroy();
    return made.rect.height;
  };

  let size: number = SIZES[0];
  for (const next of SIZES.slice(1)) {
    if (heightOf(said, size) <= rect.height) break;
    size = next;
  }
  const words = input.onOpen ? cutToFit(said, (text) => heightOf(text, size) <= rect.height) : said;
  const height = heightOf(words, size);
  // Centred on the bar while it fits there, and never off the screen's top.
  const top = Math.max(rect.y, Math.round(middle - height / 2));
  const bubble = make(words, size, top);
  const objects = [...bubble.objects];
  if (name) {
    const body = bubble.objects[1] as Phaser.GameObjects.Text;
    name.setPosition(body.x, body.y + Math.max(0, (size + 2 - name.height) / 2));
    scene.children.bringToTop(name);
    objects.push(name);
  }

  let portrait: Rect | null = null;
  if (!narrator) {
    portrait = { x: rect.x, y: middle - FACE / 2, width: FACE, height: FACE };
    objects.push(...drawPortrait(scene, input, portrait));
  }
  let foot = top + height;
  if (input.onOpen && line.note) {
    const chip = plate(scene, x + width - 4, foot - CHIP_LAP, t("story.meaning"), {
      fill: signal.caution.hex,
      ink: surface.inkOnHue.hex,
    });
    objects.push(...chip.objects);
    foot += CHIP_HEIGHT - CHIP_LAP;
  }

  // Pops from the face.
  const pivot = { x: rect.x + FACE / 2, y: middle };
  for (const object of objects) scene.children.remove(object);
  const inner = scene.add.container(-pivot.x, -pivot.y, objects);
  const popping = scene.add.container(pivot.x, pivot.y, [inner]).setDepth(DEPTH);
  // The press takes in all that is drawn: a plate or a tall line hangs below the bar.
  const hit: Rect = { ...input.hitRect, height: Math.max(input.hitRect.height, foot - input.hitRect.y) };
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
    parts: [{ x: rect.x, y: top, width: rect.width, height: foot - top }],
    strip: true,
    ...(portrait ? { portrait } : {}),
  };
}
