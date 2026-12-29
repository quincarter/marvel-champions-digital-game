/**
 * The boost card spotlight (#1388), drawn over the villain phase: a dark wash, the boost card opening in the middle of
 * the screen with its number and a line saying what it adds, then the number flying to the enemy's ATK or the scheme
 * its activation put threat on, and a ring where it lands. The pose at any moment is `spotlightFrameAt` (plain data, from the time since the
 * spotlight started), so a full redraw of the scene mid-way recreates it where it had got to and the tween carries on
 * from there, the way `ui/flip-card.ts` turns a facedown card.
 */
import type Phaser from "phaser";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { accent, border, ink, signal, surface, typeRole } from "../tokens.js";
import {
  flightPointAt,
  SPOTLIGHT_INTRO_MS,
  spotlightCardRect,
  spotlightEndAt,
  spotlightFrameAt,
  type BoostSpotlight,
  type SpotlightFrame,
  type SpotlightTiming,
} from "../view/boost-spotlight.js";
import type { AnimationSound } from "../view/animation-sounds.js";
import type { Rect } from "../view/layout.js";
import { boostNumberPop, boostPopAt, boostSpotlightCues, playDueCues } from "../view/spotlight-motion.js";
import { noteHoverCard } from "./card-hover-preview.js";
import { cardSpotlightInspectable } from "../view/encounter-spotlight.js";
import {
  drawSpotlightCardSide,
  drawSpotlightInspect,
  SPOTLIGHT_INSPECT_HEIGHT,
  SPOTLIGHT_INSPECT_ROOM,
} from "./spotlight-card.js";
import type { McButton } from "./widgets.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

/** Where a spotlight's sounds go, and which it has made. */
export interface SpotlightSounds {
  readonly sounded: Set<AnimationSound>;
  readonly play: (sound: AnimationSound) => void;
}

export interface BoostSpotlightDraw {
  readonly spotlight: BoostSpotlight;
  readonly art: ArtSource | null;
  readonly name: string;
  /** The whole screen: the wash covers it and the card is centred in it. */
  readonly view: Rect;
  /** The enemy or scheme card on the table, or null when it is not on screen (the number then stays on the card). */
  readonly target: Rect | null;
  readonly elapsedMs: number;
  /** Auto (a hold) or Click to continue (none), and when a click sent it on (`SpotlightTiming`). */
  readonly timing: SpotlightTiming;
  /** A tap anywhere: sends the card on, or ends it at once once it is going. */
  readonly onContinue: () => void;
  /** The Inspect button under the card, once its face is up: opens the card's Inspect sheet. */
  readonly onInspect: () => void;
  /** On a table of loose cards: the sounds of the motion, `sounded` keeping each to once over redraws. */
  readonly motion?: SpotlightSounds;
}

/** Room kept at each side of the prompt on the plate: a pad's glyph and its gap. */
export const PAD_GLYPH_ROOM = 48;

/** The spotlight as drawn: its container, which the scene's redraw destroys, and the Inspect button in it. */
export interface DrawnSpotlight {
  readonly root: Phaser.GameObjects.Container;
  readonly inspect: McButton;
  /** The line that says how to move on, for the pad's glyph beside it. */
  readonly prompt: Rect;
  /** The plate and its words, which fade together. */
  readonly words: Phaser.GameObjects.Container;
}

const TEXT_HEIGHT = 96 + SPOTLIGHT_INSPECT_ROOM;

/** Draws the spotlight and plays out the rest of it. Everything is in one container the scene's redraw destroys. */
export function drawBoostSpotlight(scene: Phaser.Scene, draw: BoostSpotlightDraw): DrawnSpotlight {
  const { spotlight, view } = draw;
  const root = scene.add.container(0, 0).setDepth(1000);
  const wash = scene.add.rectangle(view.x, view.y, view.width, view.height, surface.void.hex, 1).setOrigin(0);
  root.add(wash);

  const rect = spotlightCardRect(view, TEXT_HEIGHT);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  // The card and its words, drawn about the card's centre so one scale grows them together.
  const card = scene.add.container(cx, cy);
  const local: Rect = { x: -rect.width / 2, y: -rect.height / 2, width: rect.width, height: rect.height };
  // Each side of the card: its scan, or its name on a blank while the scan has not arrived.
  const side = (art: ArtSource | null, name: string): Phaser.GameObjects.Container =>
    drawSpotlightCardSide(scene, local, art, name);
  const back = side(CARD_BACKS.encounter, t("villain.boostSpotlight.tag"));
  const face = side(draw.art, draw.name);
  card.add([back, face]);
  root.add(card);
  // The hover popover shows the face, so the card registers for it only once it has turned over.
  let hoverNoted = false;

  // The number, as a badge on the card's top right corner: the thing that flies.
  const badgeSize = Math.max(44, Math.min(72, rect.width * 0.26));
  const badgeHome = { x: cx + rect.width / 2 - badgeSize * 0.3, y: rect.y + badgeSize * 0.3 };
  const badge = scene.add.container(badgeHome.x, badgeHome.y);
  const disc = scene.add.graphics();
  const badgeColor = spotlight.adds ? accent.heroRed.hex : signal.spent.hex;
  disc.fillStyle(badgeColor, 1).fillCircle(0, 0, badgeSize / 2);
  disc.lineStyle(border.object, surface.paper.hex, 1).strokeCircle(0, 0, badgeSize / 2);
  badge.add(disc);
  badge.add(
    scene.add
      .text(
        0,
        2,
        spotlight.amount,
        textStyle({ ...typeRole.stat, size: Math.round(badgeSize * 0.5) }, surface.paper.hex),
      )
      .setOrigin(0.5),
  );
  root.add(badge);

  // The words under the card, on an ink plate so the table behind never shows through them: what the number is added
  // to, a Boost ability still to come, and how to move on.
  const words = scene.add.container(0, 0);
  const wrap = Math.min(view.width - 48, 520);
  const top = rect.y + rect.height + 12;
  const lines: Phaser.GameObjects.Text[] = [];
  const add = (text: string, style: Phaser.Types.GameObjects.Text.TextStyle, gap: number): void => {
    const last = lines[lines.length - 1];
    const y = last ? last.y + last.height + gap : top + 10;
    lines.push(scene.add.text(cx, y, text, style).setOrigin(0.5, 0).setAlign("center").setWordWrapWidth(wrap));
  };
  add(t("villain.boostSpotlight.tag").toUpperCase(), textStyle(typeRole.label, surface.paper.hex, ink.label), 0);
  add(spotlight.line, textStyle({ ...typeRole.menuButton, size: 16 }, surface.paper.hex), 4);
  if (spotlight.abilityLine) add(spotlight.abilityLine, textStyle(typeRole.emphasis, signal.caution.hex), 4);
  // "Click to continue" waits for the player and says so; "Auto" goes on its own and can be skipped.
  const waits = draw.timing.holdMs === null && draw.timing.releaseMs === null;
  add(
    t(waits ? "villain.boostSpotlight.continue" : "villain.boostSpotlight.skip"),
    textStyle(typeRole.label, surface.paper.hex, ink.meta),
    6,
  );
  const last = lines[lines.length - 1]!;
  // The last line keeps room beside it for the pad's glyph.
  const widest = Math.max(rect.width, last.width + 2 * PAD_GLYPH_ROOM, ...lines.map((text) => text.width));
  const plateWidth = Math.min(view.width - 16, widest + 32);
  const prompt: Rect = { x: cx - last.width / 2, y: last.y, width: last.width, height: last.height };
  // The Inspect button closes the plate, under the line that says how to move on.
  const inspectTop = last.y + last.height + 8;
  const plateHeight = inspectTop + SPOTLIGHT_INSPECT_HEIGHT + 10 - top;
  const plate = scene.add.graphics();
  plate.fillStyle(surface.ink.hex, 0.92).fillRect(cx - plateWidth / 2, top, plateWidth, plateHeight);
  plate.lineStyle(border.detail, surface.paper.hex, 0.35).strokeRect(cx - plateWidth / 2, top, plateWidth, plateHeight);
  words.add([plate, ...lines]);
  root.add(words);

  // The ring on the target as the number lands.
  const ring = scene.add.graphics();
  root.add(ring);

  const target = draw.target;
  const flies = spotlight.adds && target !== null;
  // The face is up and not yet on its way: what the Inspect button shows for and acts on.
  let inspectable = false;
  const inspect = drawSpotlightInspect(scene, cx, inspectTop, () => inspectable, draw.onInspect);
  const pose = (elapsed: number): void => {
    if (!root.scene) return;
    const f: SpotlightFrame = spotlightFrameAt(elapsed, draw.timing, flies);
    wash.setAlpha(f.backdrop);
    card.setScale(f.cardScale).setAlpha(f.cardAlpha);
    if (!hoverNoted && f.side === "face" && f.turnScaleX >= 0.99) {
      hoverNoted = true;
      noteHoverCard(scene, spotlight.card, rect);
    }
    back.setVisible(f.side === "back").setScale(Math.max(0.001, f.turnScaleX), 1);
    face.setVisible(f.side === "face").setScale(Math.max(0.001, f.turnScaleX), 1);
    words.setAlpha(f.textAlpha);
    inspectable = cardSpotlightInspectable(spotlight, draw.timing, elapsed);
    inspect.container.setVisible(inspectable).setAlpha(f.cardAlpha);
    if (f.fly !== null && target) {
      const from: Rect = { x: badgeHome.x, y: badgeHome.y, width: 0, height: 0 };
      const at = flightPointAt(from, target, f.fly);
      badge
        .setPosition(at.x, at.y)
        .setScale(1 - 0.3 * f.fly)
        .setAngle(0)
        .setAlpha(f.land === null ? 1 : 1 - f.land);
    } else {
      // Before it leaves (or with nowhere to go) the badge rides the card's corner as the card grows and fades.
      const s = f.cardScale;
      badge
        .setPosition(cx + (badgeHome.x - cx) * s, cy + (badgeHome.y - cy) * s)
        .setScale(s)
        // The number comes with the face: until the card has turned, nobody knows what it adds.
        .setAlpha(f.side === "face" ? f.cardAlpha * Math.max(0, (f.turnScaleX - 0.7) / 0.3) : 0);
    }
    if (draw.motion) {
      const cues = boostSpotlightCues(draw.timing, spotlight.amount !== "0");
      playDueCues(cues, elapsed, draw.motion.sounded, draw.motion.play);
      // On a loose table the number pops on its own, a moment after the face.
      if (f.fly === null) {
        const pop = boostNumberPop(elapsed - boostPopAt(draw.timing));
        badge
          .setScale(f.cardScale * pop.scale)
          .setAngle(pop.angle)
          .setAlpha(f.cardAlpha * pop.alpha);
      }
    }
    ring.clear();
    if (f.land !== null && target) {
      const grow = 6 + 14 * f.land;
      ring.lineStyle(border.object, accent.heroRed.hex, 1 - f.land);
      ring.strokeRect(target.x - grow, target.y - grow, target.width + grow * 2, target.height + grow * 2);
    } else if (f.fly !== null && target) {
      ring.lineStyle(border.control, accent.heroRed.hex, 0.4 + 0.6 * f.fly);
      ring.strokeRect(target.x - 4, target.y - 4, target.width + 8, target.height + 8);
    }
  };
  pose(draw.elapsedMs);

  const hit = scene.add.zone(view.x, view.y, view.width, view.height).setOrigin(0).setInteractive();
  onTap(hit, () => draw.onContinue(), `boost-spotlight:${spotlight.key}`);
  root.add(hit);
  // The card's own press target, over the whole-screen one: a tap on it continues too, and it is what the card hover
  // popover finds under the pointer (a popover opens on the topmost interactive thing that holds the card).
  const cardHit = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0).setInteractive();
  // The same tap key as the screen's: a press that starts on the card and lifts just off it is still one tap.
  onTap(cardHit, () => draw.onContinue(), `boost-spotlight:${spotlight.key}`);
  root.add(cardHit);
  // Over both press targets: a press on it opens Inspect and sends nothing on.
  root.add(inspect.container);

  // Played out to its end, or, while it waits for a click, to the words having come in; it then rests there, and the
  // redraw a click makes plays the rest.
  const end = spotlightEndAt(draw.timing);
  const until = Number.isFinite(end) ? end : SPOTLIGHT_INTRO_MS + 200;
  const remaining = until - draw.elapsedMs;
  if (remaining > 0)
    scene.tweens.addCounter({
      from: draw.elapsedMs,
      to: until,
      duration: remaining,
      onUpdate: (tween) => {
        // A redraw destroyed this spotlight: its own tween has nothing left to move.
        if (!root.scene) tween.stop();
        else pose(tween.getValue() ?? until);
      },
    });
  return { root, inspect, prompt, words };
}
