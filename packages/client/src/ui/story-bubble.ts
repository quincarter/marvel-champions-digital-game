/**
 * The table's story bubble (#1681): who is speaking in a round portrait, what they say in a comic bubble with its tail
 * on them (a narrator speaks in a yellow caption box instead), and what it means for the game on a strip under it. A
 * note on the table, like the opportunistic tip: no dim, no gate, and only its own patch takes a tap. It takes the
 * tip's spot when nothing is there to be covered, else the clearest patch of the table (`placeStory`).
 */
import type Phaser from "phaser";
import type { AnyCard } from "@mc/content";
import { artFor, type CardFace } from "../art/art-source.js";
import { cardArt } from "../art/card-art.js";
import { bakedBadge } from "../scenes/board/team-up-badge.js";
import { accent, border, signal, surface, typeRole } from "../tokens.js";
import { badgeCropRect } from "../view/badge-crop.js";
import type { BattleLine } from "../view/battle-story-model.js";
import type { Rect } from "../view/layout.js";
import { placeStory, popAt, SAME, storySizesOf, type StoryBubbleSizes } from "../view/story-bubble-model.js";
import { tipToastRectOf } from "../view/tip-toast-model.js";
import { speechBubble } from "./campaign-chrome.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

/** Above the table's cards, under the hover popover and the phase band. */
const DEPTH = 1000;
const SHADOW = 5;
const NOTE_PAD = 8;
/** How far a stat badge, a bar or a chip reaches past the words drawn on it. */
const PLATE = 10;
/** Where the face sits in a card scan's art window. */
const HERO_FACE = { x: 0.55, y: 0.3, zoom: 1.4 };
const VILLAIN_FACE = { x: 0.5, y: 0.3, zoom: 1.4 };
/** Villain art is rarely posed the same way twice: the head, read off each speaking villain's scan. */
const VILLAIN_FACES: Readonly<Record<string, typeof VILLAIN_FACE>> = {
  "21071": { x: 0.33, y: 0.22, zoom: 2.3 },
  "21092": { x: 0.37, y: 0.24, zoom: 1.8 },
  "21095": { x: 0.5, y: 0.25, zoom: 1.8 },
  "21111": { x: 0.43, y: 0.25, zoom: 1.9 },
  "21136a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21137a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21160": { x: 0.33, y: 0.24, zoom: 2 },
  "21161": { x: 0.3, y: 0.25, zoom: 2 },
};

export interface StoryBubbleInput {
  readonly line: BattleLine;
  /** The speaker's card; undefined for the narrator. */
  readonly speakerCard: AnyCard | undefined;
  /** The face of it to show: a hero's hero side, the villain's stage as it stands. */
  readonly speakerFace: CardFace;
  readonly viewport: Rect;
  readonly tabbed: boolean;
  readonly handRect: Rect;
  readonly playAreaRect: Rect | null;
  /** The hand, the bars and the controls: the bubble stands anywhere else first. */
  readonly keepClear: readonly Rect[];
  /** What a player acts on, listed once per extra weight: covering it costs more than a deck or a label. */
  readonly cards: readonly Rect[];
  /** Where this line already stands, or null for a new one or a new screen size. */
  readonly held: Rect | null;
  readonly onDismiss: () => void;
}

export interface DrawnStoryBubble {
  /** Sets the pop to `elapsed` ms after the line appeared. */
  readonly pop: (elapsed: number) => void;
  /** The whole of it, on screen, to hand back as `held` on the next draw. */
  readonly bounds: Rect;
  /** The patches that take a tap, on screen. */
  readonly rects: readonly Rect[];
}

export function drawStoryBubble(scene: Phaser.Scene, input: StoryBubbleInput): DrawnStoryBubble {
  const { line } = input;
  const narrator = line.speaker === null;
  const sizes = storySizesOf(input.viewport, input.tabbed, narrator);
  // Read before anything of the bubble's own is added to the table.
  const drawn = inkOnTable(scene, input.viewport);
  const left = narrator ? 0 : sizes.portrait + sizes.gap;

  const preferred = (size: { readonly width: number; readonly height: number }): Rect =>
    tipToastRectOf({
      viewport: input.viewport,
      tabbed: input.tabbed,
      handRect: input.handRect,
      playAreaRect: input.playAreaRect,
      ...size,
    });

  /** The words at one width, built and given the clearest spot there is for them. */
  const lay = (bubbleWidth: number) => {
    // Everything that pops, laid out from (0, 0), the portrait's own top left corner.
    const words = narrator
      ? captionBox(scene, line.text, { ...sizes, bubbleWidth })
      : speechBubble(scene, left, 0, bubbleWidth, line.text, {
          speaker: line.speaker!.name,
          size: sizes.textSize,
          pointAt: { x: sizes.portrait, y: sizes.portrait / 2 },
        });
    const objects = [...words.objects];
    const close = scene.add
      .text(words.rect.x + words.rect.width - 10, words.rect.y + 10, "×", textStyle(typeRole.emphasis, surface.ink.hex))
      .setFontSize(16)
      .setOrigin(0.5);
    objects.push(close);
    let body: Rect = words.rect;
    if (line.note) {
      const note = noteStrip(scene, words.rect, line.note, line.citation, { ...sizes, bubbleWidth });
      objects.push(...note.objects);
      body = {
        x: body.x,
        y: body.y,
        width: Math.max(body.width, note.rect.width),
        height: note.rect.y + note.rect.height - body.y,
      };
    }
    // Held off the table until one is chosen.
    for (const object of objects) scene.children.remove(object);
    const size = { width: left + body.width + SHADOW, height: Math.max(sizes.portrait, body.height) + SHADOW };
    // What is painted, from the box's top left corner, shadow included: the portrait, then the words.
    const parts: Rect[] = [{ x: left, y: 0, width: body.width + SHADOW, height: body.height + SHADOW }];
    if (!narrator) parts.push({ x: 0, y: 0, width: left, height: sizes.portrait + SHADOW });
    const held = input.held?.width === size.width && input.held.height === size.height ? input.held : null;
    const placed = placeStory({
      viewport: input.viewport,
      ...size,
      parts,
      preferred: preferred(size),
      held,
      hard: [input.handRect, ...input.keepClear],
      soft: [...drawn, ...input.cards],
    });
    return { words, objects, body, held: held !== null, ...placed };
  };

  let laid = lay(sizes.bubbleWidth);
  if (laid.cost > SAME && !laid.held && sizes.wideWidth > sizes.bubbleWidth) {
    const wide = lay(sizes.wideWidth);
    const [kept, dropped] = wide.cost < laid.cost - SAME ? [wide, laid] : [laid, wide];
    for (const object of dropped.objects) object.destroy();
    laid = kept;
  }
  const { words, objects, body, rect: at } = laid;

  if (!narrator) drawPortrait(scene, input, { x: at.x, y: at.y, width: sizes.portrait, height: sizes.portrait });

  // The tail's tip, or the caption's middle: what the pop grows from.
  const pivot = narrator
    ? { x: body.width / 2, y: body.height / 2 }
    : { x: sizes.portrait, y: Math.min(sizes.portrait, words.rect.height) / 2 };
  const inner = scene.add.container(-pivot.x, -pivot.y, objects);
  const popping = scene.add.container(at.x + pivot.x, at.y + pivot.y, [inner]).setDepth(DEPTH);

  const rects: Rect[] = [{ x: at.x + left, y: at.y, width: body.width, height: body.height }];
  if (!narrator) rects.push({ x: at.x, y: at.y, width: left, height: sizes.portrait });
  for (const rect of rects) {
    const zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    onTap(zone, input.onDismiss, `story:${line.id}`);
  }

  return {
    pop: (elapsed) => {
      const { scale, alpha } = popAt(elapsed);
      popping.setScale(scale).setAlpha(alpha);
    },
    bounds: at,
    rects,
  };
}

/**
 * Where the table has something to see: every picture, line of text and tap zone drawn so far. Panels and grounds are
 * plain graphics and do not count, nor does anything as large as a backdrop or a whole scrolling region.
 */
function inkOnTable(scene: Phaser.Scene, viewport: Rect): Rect[] {
  const found: Rect[] = [];
  const most = viewport.width * viewport.height * 0.15;
  const visit = (object: Phaser.GameObjects.GameObject): void => {
    const shown = object as Phaser.GameObjects.GameObject & { visible?: boolean; alpha?: number };
    if (shown.visible === false || shown.alpha === 0) return;
    if (object.type === "Container" || object.type === "Layer") {
      for (const child of (object as Phaser.GameObjects.Container).list) visit(child);
      return;
    }
    if (object.type !== "Text" && object.type !== "Image" && object.type !== "Zone") return;
    const { x, y, width, height } = (object as Phaser.GameObjects.Image).getBounds();
    if (width * height <= 0 || width * height >= most) return;
    if (object.type !== "Text") return void found.push({ x, y, width, height });
    // A number or a name covered costs more than a corner of a picture, and its badge or bar reaches past the letters.
    const rect = { x: x - PLATE, y: y - PLATE, width: width + PLATE * 2, height: height + PLATE * 2 };
    for (let i = 0; i < 4; i++) found.push(rect);
  };
  for (const object of scene.children.list) visit(object);
  return found;
}

function captionBox(
  scene: Phaser.Scene,
  text: string,
  sizes: StoryBubbleSizes,
): { readonly objects: Phaser.GameObjects.GameObject[]; readonly rect: Rect } {
  const padX = 16;
  const padY = 12;
  const box = scene.add.graphics();
  const label = scene.add
    .text(padX, padY, text, textStyle({ ...typeRole.emphasis, size: sizes.textSize }, surface.inkOnHue.hex))
    .setLineSpacing(3)
    // Room on the right for the close mark.
    .setWordWrapWidth(sizes.bubbleWidth - padX * 2 - 8, true);
  const rect: Rect = {
    x: 0,
    y: 0,
    width: Math.min(sizes.bubbleWidth, label.width + padX * 2 + 8),
    height: label.height + padY * 2,
  };
  box.fillStyle(surface.ink.hex, 1).fillRect(SHADOW, SHADOW, rect.width, rect.height);
  box.fillStyle(signal.caution.hex, 1).fillRect(0, 0, rect.width, rect.height);
  box.lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(0, 0, rect.width, rect.height);
  return { objects: [box, label], rect };
}

/** What the line means for the game, small and plain on ink, with the rulebook page it restates. */
function noteStrip(
  scene: Phaser.Scene,
  above: Rect,
  note: string,
  citation: string | null,
  sizes: StoryBubbleSizes,
): { readonly objects: Phaser.GameObjects.GameObject[]; readonly rect: Rect } {
  const x = above.x;
  const y = above.y + above.height + SHADOW + 3;
  const box = scene.add.graphics();
  const label = scene.add
    .text(x + NOTE_PAD, y + NOTE_PAD, note, textStyle({ ...typeRole.body, size: sizes.noteSize }, surface.paper.hex))
    .setWordWrapWidth(sizes.bubbleWidth - NOTE_PAD * 2, true);
  const source = citation
    ? scene.add.text(0, 0, citation, textStyle({ ...typeRole.label, size: 9 }, signal.caution.hex))
    : null;
  const width = Math.max(above.width, label.width + NOTE_PAD * 2);
  const height = label.height + NOTE_PAD * 2 + (source ? source.height + 2 : 0);
  source?.setPosition(x + width - NOTE_PAD - source.width, y + NOTE_PAD + label.height + 2);
  box.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
  box.lineStyle(border.detail, surface.paper.hex, 1).strokeRect(x, y, width, height);
  return { objects: source ? [box, label, source] : [box, label], rect: { x, y, width, height } };
}

/**
 * The speaker's face in a circle, as the table's Team-Up ring draws its own: the art window of their card's scan (the
 * hero side for a hero), which frames a face far closer than a full-length picture would. With no scan yet, or none at
 * all, their initial stands in.
 */
function drawPortrait(scene: Phaser.Scene, input: StoryBubbleInput, rect: Rect): void {
  const radius = rect.width / 2;
  const cx = rect.x + radius;
  const cy = rect.y + radius;
  const ground = scene.add.graphics().setDepth(DEPTH);
  ground.fillStyle(surface.ink.hex, 1).fillCircle(cx + 3, cy + 3, radius);
  ground.fillStyle(surface.paper.hex, 1).fillCircle(cx, cy, radius);

  const card = input.speakerCard;
  const hero = input.line.voice === "you";
  const key = card ? cardArt(scene).request(scene, artFor(card, input.speakerFace)) : null;
  if (key && scene.textures.exists(key)) {
    const source = scene.textures.get(key).getSourceImage() as { width: number; height: number };
    const square = badgeCropRect(source, hero ? HERO_FACE : (VILLAIN_FACES[card!.id as string] ?? VILLAIN_FACE));
    const baked = bakedBadge(scene, key, source, 192, true, square);
    scene.add.image(rect.x, rect.y, baked).setOrigin(0, 0).setDisplaySize(rect.width, rect.height).setDepth(DEPTH);
  } else {
    scene.add
      .text(cx, cy, (input.line.speaker?.name ?? "").slice(0, 1), textStyle(typeRole.barTitle, surface.ink.hex))
      .setOrigin(0.5)
      .setDepth(DEPTH);
  }
  const ring = scene.add.graphics().setDepth(DEPTH);
  ring.lineStyle(border.object, surface.ink.hex, 1).strokeCircle(cx, cy, radius);
  ring.lineStyle(2, hero ? accent.heroRed.hex : signal.caution.hex, 1).strokeCircle(cx, cy, radius - 3);
}
