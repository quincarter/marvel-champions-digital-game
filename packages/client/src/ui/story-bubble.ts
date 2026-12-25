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
import { badgeCropRect, villainArtCodes } from "../view/badge-crop.js";
import type { BattleLine } from "../view/battle-story-model.js";
import type { Rect } from "../view/layout.js";
import {
  HARD,
  placeStory,
  popAt,
  SAME,
  storySizesOf,
  type StoryBubbleSizes,
  type StorySpot,
  type Weighted,
} from "../view/story-bubble-model.js";
import { tipToastRectOf } from "../view/tip-toast-model.js";
import { speechBubble } from "./campaign-chrome.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";
import { clipLine } from "./widgets.js";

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
  "16058": { x: 0.52, y: 0.19, zoom: 2.7 },
  "16070": { x: 0.59, y: 0.21, zoom: 2.5 },
  "16080a": { x: 0.76, y: 0.22, zoom: 2.6 },
  "16081a": { x: 0.76, y: 0.22, zoom: 2.6 },
  "16088": { x: 0.65, y: 0.245, zoom: 3.2 },
  "16103": { x: 0.565, y: 0.168, zoom: 3.6 },
  "21071": { x: 0.33, y: 0.22, zoom: 2.3 },
  "21092": { x: 0.37, y: 0.24, zoom: 1.8 },
  "21095": { x: 0.5, y: 0.25, zoom: 1.8 },
  "21111": { x: 0.43, y: 0.25, zoom: 1.9 },
  "21136a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21137a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21160": { x: 0.33, y: 0.24, zoom: 2 },
  "21161": { x: 0.3, y: 0.25, zoom: 2 },
  "04058": { x: 0.33, y: 0.21, zoom: 2.3 },
  "04059": { x: 0.37, y: 0.21, zoom: 2.3 },
  "04060": { x: 0.36, y: 0.21, zoom: 2.3 },
  "04076": { x: 0.54, y: 0.235, zoom: 2.6 },
  "04077": { x: 0.6, y: 0.26, zoom: 2.6 },
  "04078": { x: 0.59, y: 0.26, zoom: 2.6 },
  "04093": { x: 0.485, y: 0.175, zoom: 2.6 },
  "04094": { x: 0.59, y: 0.17, zoom: 2.6 },
  "04095": { x: 0.55, y: 0.17, zoom: 2.6 },
  "04109": { x: 0.567, y: 0.345, zoom: 1.9 },
  "04110": { x: 0.54, y: 0.33, zoom: 1.9 },
  "04111": { x: 0.56, y: 0.33, zoom: 1.9 },
  "04125": { x: 0.4, y: 0.21, zoom: 2.4 },
  "04126": { x: 0.43, y: 0.16, zoom: 2.4 },
  "04127": { x: 0.43, y: 0.16, zoom: 2.4 },
  "27061": { x: 0.52, y: 0.262, zoom: 2.6 },
  "27062": { x: 0.47, y: 0.19, zoom: 2.6 },
  "27063": { x: 0.47, y: 0.19, zoom: 2.6 },
  "27073": { x: 0.28, y: 0.31, zoom: 2.3 },
  "27074": { x: 0.29, y: 0.26, zoom: 2.3 },
  "27075": { x: 0.29, y: 0.26, zoom: 2.3 },
  "27084": { x: 0.475, y: 0.3, zoom: 1.9 },
  "27085": { x: 0.46, y: 0.29, zoom: 1.9 },
  "27086": { x: 0.47, y: 0.29, zoom: 1.9 },
  "27094": { x: 0.317, y: 0.27, zoom: 3.2 },
  "27095": { x: 0.61, y: 0.33, zoom: 2.6 },
  "27096": { x: 0.33, y: 0.24, zoom: 3 },
  "27097": { x: 0.6, y: 0.26, zoom: 2.5 },
  "27098": { x: 0.65, y: 0.27, zoom: 3.2 },
  "27099": { x: 0.567, y: 0.275, zoom: 2.8 },
  "27113": { x: 0.65, y: 0.29, zoom: 3 },
  "27114": { x: 0.63, y: 0.32, zoom: 3 },
  "27115": { x: 0.64, y: 0.32, zoom: 3 },
};

/** Where the head is on the stage being shown, else on the card's first, else where most are. */
function villainFace(card: AnyCard, face: CardFace): typeof VILLAIN_FACE {
  const code = villainArtCodes(card, face).find((candidate) => candidate in VILLAIN_FACES);
  return code === undefined ? VILLAIN_FACE : VILLAIN_FACES[code]!;
}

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
  /** What a player acts on: covering it costs more than a deck or a label. */
  readonly cards: readonly Weighted[];
  /** Where this line already stands, or null for a new line, screen size or tab. */
  readonly spot: StorySpot | null;
  readonly onDismiss: () => void;
}

export interface DrawnStoryBubble {
  /** Sets the pop to `elapsed` ms after the line appeared. */
  readonly pop: (elapsed: number) => void;
  /** The whole of it, on screen, and the width its words were laid out at: hand them back as the next `spot`. */
  readonly bounds: Rect;
  readonly width: number;
  /** The patches that take a tap, on screen. */
  readonly rects: readonly Rect[];
  /** A phone's one-line strip, which a press opens rather than closes. */
  readonly strip?: true;
}

export function drawStoryBubble(scene: Phaser.Scene, input: StoryBubbleInput): DrawnStoryBubble {
  const { line } = input;
  const narrator = line.speaker === null;
  const sizes = storySizesOf(input.viewport, input.tabbed, narrator);
  // Read before anything of the bubble's own is added to the table, and only to place a line that has no spot yet.
  const obstacles: Weighted[] = input.spot
    ? []
    : [
        ...[input.handRect, ...input.keepClear].map((rect) => ({ rect, weight: HARD })),
        ...inkOnTable(scene, input.viewport),
        ...input.cards,
      ];
  const left = narrator ? 0 : sizes.portrait + sizes.gap;

  const preferred = (size: { readonly width: number; readonly height: number }): Rect =>
    tipToastRectOf({
      viewport: input.viewport,
      tabbed: input.tabbed,
      handRect: input.handRect,
      playAreaRect: input.playAreaRect,
      ...size,
    });

  /** The words at one width, built and, for a line with no spot yet, given the clearest one there is for them. */
  const lay = (bubbleWidth: number) => {
    // Everything that pops, laid out from (0, 0), the portrait's own top left corner.
    const words = narrator
      ? captionBox(scene, line.text, { ...sizes, bubbleWidth })
      : speechBubble(scene, left, 0, bubbleWidth, line.meaning ? `${line.text}\n(${line.meaning})` : line.text, {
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
    if (input.spot) {
      const rect = { x: input.spot.bounds.x, y: input.spot.bounds.y, ...size };
      return { words, objects, body, bubbleWidth, rect, cost: 0 };
    }
    // What is painted, from the box's top left corner, shadow included: the portrait, then the words.
    const parts: Rect[] = [{ x: left, y: 0, width: body.width + SHADOW, height: body.height + SHADOW }];
    if (!narrator) parts.push({ x: 0, y: 0, width: left, height: sizes.portrait + SHADOW });
    const placed = placeStory({ viewport: input.viewport, ...size, parts, preferred: preferred(size), obstacles });
    return { words, objects, body, bubbleWidth, ...placed };
  };

  let laid = lay(input.spot?.width ?? sizes.bubbleWidth);
  if (laid.cost > SAME && sizes.wideWidth > sizes.bubbleWidth) {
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
    width: laid.bubbleWidth,
    rects,
  };
}

export interface StoryStripInput {
  readonly line: BattleLine;
  readonly speakerCard: AnyCard | undefined;
  readonly speakerFace: CardFace;
  /** The strip as painted, and the taller patch that takes its tap. */
  readonly rect: Rect;
  readonly hitRect: Rect;
  /** Absent for a line that leaves by itself: no mark, no press, and the whole text in up to two lines. */
  readonly onOpen?: () => void;
}

/**
 * A phone's one line of a story line: the face, the name, how it starts, and a mark that it opens. It stands in the
 * log's place in the title bar, over no card and no control.
 */
export function drawStoryStrip(scene: Phaser.Scene, input: StoryStripInput): DrawnStoryBubble {
  const { line, rect } = input;
  const narrator = line.speaker === null;
  const middle = rect.y + rect.height / 2;
  const box = scene.add.graphics();
  box.fillStyle(narrator ? signal.caution.hex : surface.card.hex, 1);
  box.fillRect(rect.x, rect.y, rect.width, rect.height);
  box.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  // The title bar is ink: a paper keyline sets the strip off it.
  box.lineStyle(1, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
  const objects: Phaser.GameObjects.GameObject[] = [box];

  let x = rect.x + 8;
  if (!narrator) {
    const side = Math.min(32, rect.height - 6);
    const face = { x: rect.x + 4, y: middle - side / 2, width: side, height: side };
    objects.push(...drawPortrait(scene, input, face));
    x = face.x + face.width + 8;
  }
  const ink = narrator ? surface.inkOnHue.hex : surface.ink.hex;
  const opens = input.onOpen;
  const mark = opens
    ? scene.add
        .text(rect.x + rect.width - 10, middle, "▾", textStyle(typeRole.emphasis, ink))
        .setFontSize(18)
        .setOrigin(1, 0.5)
    : null;
  if (mark) objects.push(mark);
  const right = mark ? mark.x - mark.width - 8 : rect.x + rect.width - 8;
  let name: Phaser.GameObjects.Text | null = null;
  const start = x;
  if (line.speaker) {
    name = scene.add
      .text(x, middle, line.speaker.name.toUpperCase(), textStyle(typeRole.label, accent.heroRed.hex))
      .setOrigin(0, 0.5);
    clipLine(name, rect.width * 0.4);
    objects.push(name);
    x += name.width + 8;
  }
  // A line that opens says the rest there; one that does not says all of it here, Groot's meaning with it.
  const said = !opens && line.meaning ? `${line.text} (${line.meaning})` : line.text;
  const words = scene.add.text(x, middle, said, textStyle({ ...typeRole.emphasis, size: 13 }, ink)).setOrigin(0, 0.5);
  objects.push(words);
  if (opens) clipLine(words, right - x);
  else if (words.width > right - x) {
    // The face says who: the name gives its room to the words.
    name?.setVisible(false);
    words
      .setX(start)
      .setFontSize(11)
      .setWordWrapWidth(right - start, true)
      .setMaxLines(2);
  }

  // Pops from the face, or the caption's left end.
  const pivot = { x: rect.x + 20, y: middle };
  const inner = scene.add.container(-pivot.x, -pivot.y, objects);
  const popping = scene.add.container(pivot.x, pivot.y, [inner]).setDepth(DEPTH);
  if (opens) {
    const zone = scene.add
      .zone(input.hitRect.x, input.hitRect.y, input.hitRect.width, input.hitRect.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    onTap(zone, opens, `story-strip:${line.id}`);
  }

  return {
    pop: (elapsed) => {
      const { scale, alpha } = popAt(elapsed);
      popping.setScale(scale).setAlpha(alpha);
    },
    bounds: input.hitRect,
    width: rect.width,
    rects: opens ? [input.hitRect] : [],
    strip: true,
  };
}

/**
 * Where the table has something to see: every picture, line of text and tap zone drawn so far. Panels and grounds are
 * plain graphics and do not count, nor does anything as large as a backdrop or a whole scrolling region.
 */
function inkOnTable(scene: Phaser.Scene, viewport: Rect): Weighted[] {
  const found: Weighted[] = [];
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
    if (object.type !== "Text") return void found.push({ rect: { x, y, width, height }, weight: 1 });
    // A number or a name covered costs more than a corner of a picture, and its badge or bar reaches past the letters.
    const rect = { x: x - PLATE, y: y - PLATE, width: width + PLATE * 2, height: height + PLATE * 2 };
    found.push({ rect, weight: 4 });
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
function drawPortrait(
  scene: Phaser.Scene,
  input: Pick<StoryBubbleInput, "line" | "speakerCard" | "speakerFace">,
  rect: Rect,
): Phaser.GameObjects.GameObject[] {
  const radius = rect.width / 2;
  const cx = rect.x + radius;
  const cy = rect.y + radius;
  const ground = scene.add.graphics().setDepth(DEPTH);
  ground.fillStyle(surface.ink.hex, 1).fillCircle(cx + 3, cy + 3, radius);
  ground.fillStyle(surface.paper.hex, 1).fillCircle(cx, cy, radius);

  const objects: Phaser.GameObjects.GameObject[] = [ground];
  const card = input.speakerCard;
  const hero = input.line.voice === "you";
  const key = card ? cardArt(scene).request(scene, artFor(card, input.speakerFace)) : null;
  if (key && scene.textures.exists(key)) {
    const source = scene.textures.get(key).getSourceImage() as { width: number; height: number };
    const square = badgeCropRect(source, hero ? HERO_FACE : villainFace(card!, input.speakerFace));
    const baked = bakedBadge(scene, key, source, 192, true, square);
    const image = scene.add.image(rect.x, rect.y, baked).setOrigin(0, 0).setDisplaySize(rect.width, rect.height);
    objects.push(image.setDepth(DEPTH));
  } else {
    const initial = scene.add
      .text(cx, cy, (input.line.speaker?.name ?? "").slice(0, 1), textStyle(typeRole.barTitle, surface.ink.hex))
      .setOrigin(0.5);
    objects.push(initial.setDepth(DEPTH));
  }
  const ring = scene.add.graphics().setDepth(DEPTH);
  ring.lineStyle(border.object, surface.ink.hex, 1).strokeCircle(cx, cy, radius);
  ring.lineStyle(2, hero ? accent.heroRed.hex : signal.caution.hex, 1).strokeCircle(cx, cy, radius - 3);
  return [...objects, ring];
}
