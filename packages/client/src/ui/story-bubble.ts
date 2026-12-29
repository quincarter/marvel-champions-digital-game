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
import { bakedBadge } from "../art/baked-badge.js";
import { villainFaceOf } from "../campaign/battle/villain-faces.js";
import { t } from "../i18n/translate.js";
import { accent, border, hit, signal, surface, typeRole } from "../tokens.js";
import { badgeCropRect } from "../view/badge-crop.js";
import type { BattleLine } from "../view/battle-story-model.js";
import type { Rect } from "../view/layout.js";
import {
  coversCard,
  HARD,
  NARRATION_SHADOW,
  placeStory,
  popAt,
  twoPopsAt,
  SAME,
  storySizesOf,
  stripHasRoom,
  type StoryBubbleSizes,
  type StorySpot,
  type Weighted,
} from "../view/story-bubble-model.js";
import { tipToastRectOf } from "../view/tip-toast-model.js";
import { speechBubble } from "./campaign-chrome.js";
import { CHIP_HEIGHT, CHIP_LAP, cutToFit, plate } from "./story-fit.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";
import { clipLine } from "./widgets.js";

/** Above the table's cards, under the hover popover and the phase band. */
export const DEPTH = 1000;
export const SHADOW = NARRATION_SHADOW;
const NOTE_PAD = 8;
/** A bubble over its speaker's side: in from the edge, and its tail this far below it. */
const OVER_INSET = 16;
const OVER_TAIL = 24;
/** Over the faces: how far past them a story line's plate may reach, and the width kept for the corner tag. */
const FACE_REACH = 14;
const FACE_TAG = 48;
/** A headline bubble stands under the title bar. */
const HEADLINE_TOP = 48;
/** A headline bubble keeps this far off the left edge. */
const HEADLINE_INSET = 4;
/** How far a stat badge, a bar or a chip reaches past the words drawn on it. */
const PLATE = 10;
/** Where the face sits in a card scan's art window. */
const HERO_FACE = { x: 0.55, y: 0.3, zoom: 1.4 };
export interface StoryBubbleInput {
  readonly line: BattleLine;
  /** The speaker's card; undefined for the narrator. */
  readonly speakerCard: AnyCard | undefined;
  /** The face of it to show: a hero's hero side, the villain's stage as it stands. */
  readonly speakerFace: CardFace;
  readonly viewport: Rect;
  readonly smallScreen: boolean;
  readonly handRect: Rect;
  readonly playAreaRect: Rect | null;
  /** The hand, the bars and the controls: the bubble stands anywhere else first. */
  readonly keepClear: readonly Rect[];
  /** What a player acts on: covering it costs more than a deck or a label. */
  readonly cards: readonly Weighted[];
  /** Where this line already stands, or null for a new line, screen size or tab. */
  readonly spot: StorySpot | null;
  /** Draw nothing, and answer null, when the best spot lies over a card: the line has a strip to go to instead. */
  readonly offCards?: boolean;
  /** Absent for a line that leaves by itself (banter): no close mark and no press, so a click goes under it. */
  readonly onDismiss?: () => void;
  /** Opens the Mission guide on the line's rule note: the note then says so and takes its own press. */
  readonly onGuide?: () => void;
  /** The portrait pops by itself and the bubble opens after it (`twoPopsAt`). */
  readonly twoPops?: boolean;
  /**
   * The free band at the head of the speaker's own side of a table that shows the two side by side, over their picture
   * and clear of their card and labels: the bubble stands there, its tail down to them, with no portrait. A line too
   * tall for it is placed as on any other table.
   */
  readonly over?: Rect;
  /** The head of the screen, under the title bar and across it: a phone's line, opened by the player's own press. */
  readonly headline?: boolean;
}

export interface DrawnStoryBubble {
  /** Sets the pop to `elapsed` ms after the line appeared. */
  readonly pop: (elapsed: number) => void;
  /** The whole of it, on screen, and the width its words were laid out at: hand them back as the next `spot`. */
  readonly bounds: Rect;
  readonly width: number;
  /** The patches that take a tap, on screen; none for a line that leaves by itself. */
  readonly rects: readonly Rect[];
  /** The rule note's own patch, which opens the Mission guide; absent with no note or no guide to open. */
  readonly guide?: Rect;
  /** What is painted, for the check that no card lies under it. */
  readonly parts: readonly Rect[];
  /** A phone's one-line strip, which a press opens rather than closes. */
  readonly strip?: true;
  /** The speaker's portrait, for the card popover over it. */
  readonly portrait?: Rect;
}

export function drawStoryBubble(
  scene: Phaser.Scene,
  input: StoryBubbleInput & { readonly offCards?: false },
): DrawnStoryBubble;
export function drawStoryBubble(scene: Phaser.Scene, input: StoryBubbleInput): DrawnStoryBubble | null;
export function drawStoryBubble(scene: Phaser.Scene, input: StoryBubbleInput): DrawnStoryBubble | null {
  const { line } = input;
  const narrator = line.speaker === null;
  const sizes = storySizesOf(input.viewport, input.smallScreen, narrator);
  // Read before anything of the bubble's own is added to the table, and only to place a line that has no spot yet.
  const { over } = input;
  const obstacles: Weighted[] =
    input.spot || over || input.headline
      ? []
      : [
          ...[input.handRect, ...input.keepClear].map((rect) => ({ rect, weight: HARD })),
          ...inkOnTable(scene, input.viewport),
          ...input.cards,
        ];
  // Over its speaker's picture the bubble needs no face of its own.
  const faceless = narrator || !!over;
  const left = faceless ? 0 : sizes.portrait + sizes.gap;

  const preferred = (size: { readonly width: number; readonly height: number }): Rect =>
    tipToastRectOf({
      viewport: input.viewport,
      smallScreen: input.smallScreen,
      handRect: input.handRect,
      playAreaRect: input.playAreaRect,
      ...size,
    });

  /** The words at one width, built and, for a line with no spot yet, given the clearest one there is for them. */
  const lay = (bubbleWidth: number) => {
    // Everything that pops, laid out from (0, 0), the portrait's own top left corner.
    let words = narrator
      ? narrationBox(scene, line.text, { ...sizes, bubbleWidth })
      : speechBubble(scene, left, 0, bubbleWidth, line.meaning ? `${line.text}\n(${line.meaning})` : line.text, {
          speaker: line.speaker!.name,
          size: sizes.textSize,
          ...(over ? {} : { pointAt: { x: sizes.portrait, y: sizes.portrait / 2 } }),
        });
    // The tail down to the speaker: the bubble is built again once its height is known. A note under it stands there
    // instead, and the bubble goes without.
    if (over && !narrator && !line.note) {
      const { rect } = words;
      for (const object of words.objects) object.destroy();
      words = speechBubble(scene, 0, 0, bubbleWidth, line.meaning ? `${line.text}\n(${line.meaning})` : line.text, {
        speaker: line.speaker!.name,
        size: sizes.textSize,
        pointAt: { x: rect.width / 2, y: rect.height + OVER_TAIL },
      });
    }
    const objects = [...words.objects];
    if (input.onDismiss) {
      const x = words.rect.x + words.rect.width - 10;
      const close = scene.add
        .text(x, words.rect.y + 10, "×", textStyle(typeRole.emphasis, surface.ink.hex))
        .setFontSize(16)
        .setOrigin(0.5);
      objects.push(close);
    }
    let body: Rect = words.rect;
    let noteRect: Rect | null = null;
    if (line.note) {
      const link = input.onGuide ? t("differences.guide") : null;
      const note = noteStrip(scene, words.rect, line.note, line.citation, link, { ...sizes, bubbleWidth });
      objects.push(...note.objects);
      noteRect = note.rect;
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
    if (over) {
      const rect = { x: over.x + OVER_INSET, y: over.y, ...size };
      return { words, objects, body, noteRect, bubbleWidth, rect, cost: 0 };
    }
    if (input.headline) {
      const rect = { x: input.viewport.x + HEADLINE_INSET, y: input.viewport.y + HEADLINE_TOP, ...size };
      return { words, objects, body, noteRect, bubbleWidth, rect, cost: 0 };
    }
    if (input.spot) {
      const rect = { x: input.spot.bounds.x, y: input.spot.bounds.y, ...size };
      return { words, objects, body, noteRect, bubbleWidth, rect, cost: 0 };
    }
    // What is painted, from the box's top left corner, shadow included: the portrait, then the words.
    const parts: Rect[] = [{ x: left, y: 0, width: body.width + SHADOW, height: body.height + SHADOW }];
    if (!faceless) parts.push({ x: 0, y: 0, width: left, height: sizes.portrait + SHADOW });
    const placed = placeStory({ viewport: input.viewport, ...size, parts, preferred: preferred(size), obstacles });
    return { words, objects, body, noteRect, bubbleWidth, ...placed };
  };

  const across = over ? Math.min(sizes.bubbleWidth, over.width - OVER_INSET * 2) : sizes.bubbleWidth;
  const full = input.viewport.width - left - HEADLINE_INSET * 2 - SHADOW;
  let laid = lay(input.headline ? full : over ? across : (input.spot?.width ?? across));
  if (!over && !input.headline && laid.cost > SAME && sizes.wideWidth > sizes.bubbleWidth) {
    const wide = lay(sizes.wideWidth);
    const [kept, dropped] = wide.cost < laid.cost - SAME ? [wide, laid] : [laid, wide];
    for (const object of dropped.objects) object.destroy();
    laid = kept;
  }
  const { words, objects, body, rect: at } = laid;
  // Too tall for the room at the head of its side: it goes where a line goes on any table.
  if (over && at.height > over.height) {
    for (const object of objects) object.destroy();
    const { over: _, ...elsewhere } = input;
    return drawStoryBubble(scene, elsewhere);
  }

  const portrait = faceless ? null : { x: at.x, y: at.y, width: sizes.portrait, height: sizes.portrait };
  const parts: Rect[] = [{ x: at.x + left, y: at.y, width: body.width, height: body.height }];
  if (portrait) parts.push({ x: at.x, y: at.y, width: left, height: sizes.portrait });
  if (input.offCards && !over && coversCard(parts, input.cards)) {
    for (const object of objects) object.destroy();
    return null;
  }

  const face = portrait ? drawPortrait(scene, input, portrait) : null;
  let faced: Phaser.GameObjects.Container | null = null;
  if (input.twoPops && portrait && face) {
    const cx = portrait.x + portrait.width / 2;
    const cy = portrait.y + portrait.height / 2;
    const about = scene.add.container(-cx, -cy, face);
    faced = scene.add.container(cx, cy, [about]).setDepth(DEPTH);
  }

  // The tail's tip, or the caption's middle: what the pop grows from.
  const pivot = faceless
    ? { x: body.width / 2, y: over ? body.height : body.height / 2 }
    : { x: sizes.portrait, y: Math.min(sizes.portrait, words.rect.height) / 2 };
  const inner = scene.add.container(-pivot.x, -pivot.y, objects);
  const popping = scene.add.container(at.x + pivot.x, at.y + pivot.y, [inner]).setDepth(DEPTH);

  const { onDismiss } = input;
  const rects = onDismiss ? parts : [];
  for (const rect of rects) {
    const zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    onTap(zone, onDismiss!, `story:${line.id}`);
  }
  const { onGuide } = input;
  const guide =
    onGuide && laid.noteRect ? { ...laid.noteRect, x: at.x + laid.noteRect.x, y: at.y + laid.noteRect.y } : null;
  if (guide) {
    // Over the closing patch: the note's own press wins on the note.
    const zone = scene.add
      .zone(guide.x, guide.y, guide.width, guide.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 2)
      .setInteractive({ useHandCursor: true });
    onTap(zone, onGuide!, `story-guide:${line.id}`);
  }

  return {
    pop: (elapsed) => {
      if (input.twoPops) {
        const two = twoPopsAt(elapsed);
        faced?.setScale(two.portrait);
        popping.setScale(two.bubble.scale).setAlpha(two.bubble.alpha);
        return;
      }
      const { scale, alpha } = popAt(elapsed);
      popping.setScale(scale).setAlpha(alpha);
    },
    bounds: at,
    width: laid.bubbleWidth,
    rects,
    parts,
    ...(guide ? { guide } : {}),
    ...(portrait ? { portrait } : {}),
  };
}

/**
 * A line over the faces of a table that shows them side by side: it stands against the other one's edge and its tail
 * points at the one speaking, so it needs no portrait. A remark leaves by itself and takes no press. A story line
 * (`onOpen`) opens on a press, carries "What it means" on its lower corner where it has a rule note, and is cut where
 * it would not fit, the whole of it a press away.
 */
export function drawFaceBubble(
  scene: Phaser.Scene,
  {
    line,
    spot,
    side,
    twoPops,
    onOpen,
  }: {
    readonly line: BattleLine;
    readonly spot: Rect;
    readonly side: "hero" | "villain";
    /** It opens as a bubble does beside its portrait (`twoPopsAt`), on a table of loose cards. */
    readonly twoPops?: boolean;
    readonly onOpen?: () => void;
  },
): DrawnStoryBubble {
  const said = !onOpen && line.meaning ? `${line.text} (${line.meaning})` : line.text;
  const chip = !!onOpen && !!line.note;
  // A story line's plate may reach down onto the top of the stats, and its words keep clear of the villain's tag.
  const room = spot.height + (chip ? FACE_REACH - (CHIP_HEIGHT - CHIP_LAP) : 0);
  const corner = onOpen ? FACE_TAG : 0;
  const hero = side === "hero";
  // Any shorter and `speechBubble` draws no tail.
  const tail = 22;
  const pad = onOpen ? { x: 10, y: CHIP_LAP } : { x: 10, y: 6 };
  const widest = spot.width - tail - corner;
  // Long words take the width first, then smaller print: a taller bubble would lie over the numbers under the faces.
  const tries = [
    { size: 13, maxWidth: Math.round(widest * 0.7) },
    ...[13, 12, 11].map((size) => ({ size, maxWidth: widest })),
  ];
  let fit = tries[0]!;
  const measure = (text: string): Rect => {
    const made = speechBubble(scene, 0, 0, fit.maxWidth, text, { size: fit.size, pad });
    for (const object of made.objects) object.destroy();
    return made.rect;
  };
  for (const next of tries.slice(1)) {
    if (measure(said).height <= room) break;
    fit = next;
  }
  const shown = onOpen ? cutToFit(said, (text) => measure(text).height <= room) : said;
  const { width, height } = measure(shown);
  // Against the far edge, away from the one speaking.
  const at: Rect = {
    x: Math.round(hero ? spot.x + spot.width - corner - width : spot.x),
    y: Math.round(spot.y + Math.max(0, (room - height) / 2)),
    width,
    height,
  };
  const pointAt = { x: hero ? at.x - tail : at.x + width + tail, y: at.y + height / 2 };
  const objects = [...speechBubble(scene, at.x, at.y, fit.maxWidth, shown, { size: fit.size, pad, pointAt }).objects];
  let foot = at.y + at.height;
  if (chip) {
    const colors = { fill: signal.caution.hex, ink: surface.inkOnHue.hex };
    objects.push(...plate(scene, at.x + at.width - 4, foot - CHIP_LAP, t("story.meaning"), colors).objects);
    foot += CHIP_HEIGHT - CHIP_LAP;
  }
  for (const object of objects) scene.children.remove(object);
  const inner = scene.add.container(-pointAt.x, -pointAt.y, objects);
  const popping = scene.add.container(pointAt.x, pointAt.y, [inner]).setDepth(DEPTH);
  // A whole target, however short the line.
  const press: Rect = { ...at, height: Math.max(hit.target, foot - at.y) };
  if (onOpen) {
    const zone = scene.add
      .zone(press.x, press.y, press.width, press.height)
      .setOrigin(0, 0)
      .setDepth(DEPTH + 1)
      .setInteractive({ useHandCursor: true });
    onTap(zone, onOpen, `story-strip:${line.id}`);
  }
  return {
    pop: (elapsed) => {
      const { scale, alpha } = twoPops ? twoPopsAt(elapsed).bubble : popAt(elapsed);
      popping.setScale(scale).setAlpha(alpha);
    },
    bounds: at,
    width,
    rects: onOpen ? [press] : [],
    parts: [{ ...at, height: foot - at.y }],
    ...(onOpen ? { strip: true as const } : {}),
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
  let portrait: Rect | null = null;
  if (!narrator) {
    const side = Math.min(32, rect.height - 6);
    const face = { x: rect.x + 4, y: middle - side / 2, width: side, height: side };
    objects.push(...drawPortrait(scene, input, face));
    portrait = face;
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
  // On a strip too narrow for words beside them, the face says who.
  if (line.speaker && stripHasRoom(rect.width)) {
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
    parts: [input.rect],
    strip: true,
    ...(portrait ? { portrait } : {}),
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

/** How a narration box is set beyond a story line's: a caption with nothing to close and a lead in the display face. */
export interface NarrationBoxStyle {
  /** A few words set in the comic display face before the text, over it or (`inline`) beside it. */
  readonly lead?: { readonly words: string; readonly size: number; readonly inline: boolean };
  readonly padX?: number;
  readonly padY?: number;
  /** Room kept on the right for a close mark. */
  readonly closeRoom?: number;
}

/** The table's comic narration box, its top left corner at (0, 0): caution yellow, an ink edge and a hard shadow. */
export function narrationBox(
  scene: Phaser.Scene,
  text: string,
  sizes: Pick<StoryBubbleSizes, "textSize" | "bubbleWidth">,
  style: NarrationBoxStyle = {},
): { readonly objects: Phaser.GameObjects.GameObject[]; readonly rect: Rect } {
  const { lead, padX = 16, padY = 12, closeRoom = 8 } = style;
  const box = scene.add.graphics();
  const title = lead
    ? scene.add.text(padX, padY, lead.words, textStyle({ ...typeRole.barTitle, size: lead.size }, surface.inkOnHue.hex))
    : null;
  const beside = title && lead!.inline ? title.width + 8 : 0;
  const under = title && !lead!.inline ? title.height + 2 : 0;
  const label = scene.add
    .text(
      padX + beside,
      padY + under,
      text,
      textStyle({ ...typeRole.emphasis, size: sizes.textSize }, surface.inkOnHue.hex),
    )
    .setLineSpacing(3)
    .setWordWrapWidth(sizes.bubbleWidth - padX * 2 - closeRoom - beside, true);
  const inner = Math.max(label.width + beside, under ? title!.width : 0);
  const height = Math.max(under + label.height, title ? title.height : 0);
  const rect: Rect = {
    x: 0,
    y: 0,
    width: Math.min(sizes.bubbleWidth, inner + padX * 2 + closeRoom),
    height: height + padY * 2,
  };
  // Beside each other, the two sit on one middle.
  if (title && lead!.inline) {
    title.setY(padY + (height - title.height) / 2);
    label.setY(padY + (height - label.height) / 2);
  }
  box.fillStyle(surface.ink.hex, 1).fillRect(SHADOW, SHADOW, rect.width, rect.height);
  box.fillStyle(signal.caution.hex, 1).fillRect(0, 0, rect.width, rect.height);
  box.lineStyle(border.object, surface.inkOnHue.hex, 1).strokeRect(0, 0, rect.width, rect.height);
  return { objects: title ? [box, title, label] : [box, label], rect };
}

/**
 * What the line means for the game, small and plain on ink, with the rulebook page it restates and, where a press opens
 * the Mission guide on it, `link` saying so.
 */
function noteStrip(
  scene: Phaser.Scene,
  above: Rect,
  note: string,
  citation: string | null,
  link: string | null,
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
  const opens = link
    ? scene.add.text(0, 0, `${link} ▸`, textStyle({ ...typeRole.label, size: 11 }, signal.caution.hex))
    : null;
  const footWidth = (source?.width ?? 0) + (opens?.width ?? 0) + (source && opens ? 16 : 0);
  const width = Math.max(above.width, Math.max(label.width, footWidth) + NOTE_PAD * 2);
  const foot = Math.max(source?.height ?? 0, opens?.height ?? 0);
  // A note that opens something is a whole target, however short its words.
  const height = Math.max(label.height + NOTE_PAD * 2 + (foot ? foot + 4 : 0), opens ? hit.target : 0);
  const base = y + height - NOTE_PAD;
  opens?.setPosition(x + NOTE_PAD, base - opens.height);
  source?.setPosition(x + width - NOTE_PAD - source.width, base - source.height);
  box.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
  box.lineStyle(border.detail, surface.paper.hex, 1).strokeRect(x, y, width, height);
  const objects = [box, label, ...(source ? [source] : []), ...(opens ? [opens] : [])];
  return { objects, rect: { x, y, width, height } };
}

/**
 * The speaker's face in a circle, as the table's Team-Up ring draws its own: the art window of their card's scan (the
 * hero side for a hero), which frames a face far closer than a full-length picture would. With no scan yet, or none at
 * all, their initial stands in.
 */
export function drawPortrait(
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
    const square = badgeCropRect(source, hero ? HERO_FACE : villainFaceOf(card!, input.speakerFace));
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
