/**
 * The encounter card spotlight (#1531), drawn over the villain phase or the table: a dark wash, an "Encounter card 3 of
 * 7" heading, and the card coming facedown out of its pile (the hero's dealt cards or the encounter deck; from the
 * bottom of the screen when no pile is on screen) to the middle of the screen. A press turns it over (Auto turns it on
 * its own) and the line under it says who revealed it; the next press sends it on. The pose at any moment is
 * `encounterFrameAt` (plain data, from the time since the spotlight started), so a full redraw mid-way recreates it
 * where it had got to and the tween carries on from there, as the boost card spotlight (`ui/boost-spotlight.ts`) does.
 */
import type Phaser from "phaser";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { accent, border, ink, surface, typeRole } from "../tokens.js";
import {
  cardSpotlightInspectable,
  ENCOUNTER_ENTER_MS,
  ENCOUNTER_TURN_MS,
  encounterCardRect,
  encounterEndAt,
  encounterFrameAt,
  encounterStartRect,
  encounterTurnAt,
  type EncounterSpotlight,
  type EncounterTiming,
} from "../view/encounter-spotlight.js";
import type { Rect } from "../view/layout.js";
import { encounterSpotlightCues, playDueCues } from "../view/spotlight-motion.js";
import { noteHoverCardId } from "./card-hover-preview.js";
import { PAD_GLYPH_ROOM, type DrawnSpotlight, type SpotlightSounds } from "./boost-spotlight.js";
import {
  drawSpotlightCardSide,
  drawSpotlightInspect,
  SPOTLIGHT_INSPECT_HEIGHT,
  SPOTLIGHT_INSPECT_ROOM,
} from "./spotlight-card.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

export interface EncounterSpotlightDraw {
  readonly spotlight: EncounterSpotlight;
  readonly art: ArtSource | null;
  readonly name: string;
  /** The card's id, for the hover popover once it is face up; null when it is not known. */
  readonly cardId: string | null;
  /** The whole screen: the wash covers it and the card comes to its middle. */
  readonly view: Rect;
  /** The pile the card comes out of on the table, or null to bring it up from the bottom of the screen. */
  readonly pile: Rect | null;
  readonly elapsedMs: number;
  readonly timing: EncounterTiming;
  /** A press anywhere: turns the card over, sends it on, or ends it at once once it is going. */
  readonly onPress: () => void;
  /** The Inspect button under the card, once it is face up: opens the card's Inspect sheet. */
  readonly onInspect: () => void;
  /** On a table of loose cards: the sounds of the motion, `sounded` keeping each to once over redraws. */
  readonly motion?: SpotlightSounds;
}

const HEAD_HEIGHT = 44;
const TEXT_HEIGHT = 84 + SPOTLIGHT_INSPECT_ROOM;

/** Where the card comes to rest in `view` (for a scene's debug hook and its tests). */
export const encounterSpotlightCardRect = (view: Rect): Rect => encounterCardRect(view, HEAD_HEIGHT, TEXT_HEIGHT);

/** Draws the spotlight and plays out the rest of it. Everything is in one container the scene's redraw destroys. */
export function drawEncounterSpotlight(scene: Phaser.Scene, draw: EncounterSpotlightDraw): DrawnSpotlight {
  const { spotlight, view, timing } = draw;
  const root = scene.add.container(0, 0).setDepth(1000);
  const wash = scene.add.rectangle(view.x, view.y, view.width, view.height, surface.void.hex, 1).setOrigin(0);
  root.add(wash);

  const rect = encounterSpotlightCardRect(view);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const start = encounterStartRect(view, rect, draw.pile);
  const startScale = start.height / rect.height;
  const sx = start.x + start.width / 2;
  const sy = start.y + start.height / 2;

  // The card, drawn about its centre so one scale and one position move it from its pile.
  const card = scene.add.container(cx, cy);
  const local: Rect = { x: -rect.width / 2, y: -rect.height / 2, width: rect.width, height: rect.height };
  const side = (art: ArtSource | null, name: string): Phaser.GameObjects.Container =>
    drawSpotlightCardSide(scene, local, art, name);
  // The back never names the card or its type: nobody knows what it is until it turns over.
  const back = side(CARD_BACKS.encounter, t("villain.encounterSpotlight.tag"));
  const face = side(draw.art, draw.name);
  card.add([back, face]);

  // The heading over the card, on an ink plate with the villain's red at its edge: what this moment is.
  const headStyle = textStyle(typeRole.barTitle, surface.paper.hex);
  const headText = scene.add.text(cx, rect.y - HEAD_HEIGHT / 2 - 4, spotlight.heading.toUpperCase(), headStyle);
  headText.setOrigin(0.5);
  const headPlate = scene.add.graphics();
  const plateHead = (): void => {
    const w = Math.min(view.width - 16, headText.width + 36);
    const h = headText.height + 12;
    headPlate.clear();
    headPlate.fillStyle(surface.ink.hex, 0.92).fillRect(cx - w / 2, headText.y - h / 2, w, h);
    headPlate.fillStyle(accent.heroRed.hex, 1).fillRect(cx - w / 2, headText.y - h / 2, 4, h);
  };
  plateHead();
  const head = scene.add.container(0, 0, [headPlate, headText]);

  // The words under the card: who revealed it (once it is face up), and what a press does now.
  const wrap = Math.min(view.width - 48, 520);
  const top = rect.y + rect.height + 12;
  const lineText = scene.add
    .text(cx, top + 10, spotlight.line, textStyle({ ...typeRole.menuButton, size: 16 }, surface.paper.hex))
    .setOrigin(0.5, 0)
    .setAlign("center")
    .setWordWrapWidth(wrap);
  const promptY = (spotlight.line ? lineText.y + lineText.height + 6 : top + 10) as number;
  const promptStyle = textStyle(typeRole.label, surface.paper.hex, ink.meta);
  // "Click to continue" waits for the player and says so; "Auto" goes on its own and can be skipped.
  const waits = timing.holdMs === null;
  const prompt = (key: Parameters<typeof t>[0]): Phaser.GameObjects.Text =>
    scene.add.text(cx, promptY, t(key), promptStyle).setOrigin(0.5, 0).setAlign("center").setWordWrapWidth(wrap);
  const turnPrompt = prompt("villain.encounterSpotlight.turn");
  const onPrompt = prompt(waits ? "villain.boostSpotlight.continue" : "villain.boostSpotlight.skip");
  // The Inspect button closes the plate, under the line that says what a press does.
  const inspectTop = Math.max(turnPrompt.y + turnPrompt.height, onPrompt.y + onPrompt.height) + 8;
  const bottom = inspectTop + SPOTLIGHT_INSPECT_HEIGHT + 10;
  // The prompt keeps room beside it for the pad's glyph.
  const widest = Math.max(rect.width, lineText.width, Math.max(turnPrompt.width, onPrompt.width) + 2 * PAD_GLYPH_ROOM);
  const plateWidth = Math.min(view.width - 16, widest + 32);
  const plate = scene.add.graphics();
  plate.fillStyle(surface.ink.hex, 0.92).fillRect(cx - plateWidth / 2, top, plateWidth, bottom - top);
  plate
    .lineStyle(border.detail, surface.paper.hex, 0.35)
    .strokeRect(cx - plateWidth / 2, top, plateWidth, bottom - top);
  const words = scene.add.container(0, 0, [plate, lineText, turnPrompt, onPrompt]);

  root.add([words, card, head]);

  let hoverNoted = false;
  // Face up and not yet on its way: what the Inspect button shows for and acts on. Never while it is facedown, so the
  // button cannot show the card before the player has turned it.
  let inspectable = false;
  const inspect = drawSpotlightInspect(scene, cx, inspectTop, () => inspectable, draw.onInspect);
  const pose = (elapsed: number): void => {
    if (!root.scene) return;
    const f = encounterFrameAt(elapsed, timing, spotlight.faceUp);
    if (draw.motion)
      playDueCues(encounterSpotlightCues(timing, spotlight.faceUp), elapsed, draw.motion.sounded, draw.motion.play);
    wash.setAlpha(f.backdrop);
    const scale = (startScale + (1 - startScale) * f.travel) * f.cardScale;
    card
      .setPosition(sx + (cx - sx) * f.travel, sy + (cy - sy) * f.travel)
      .setScale(scale)
      // It tips back as it lifts off its pile and straightens as it comes to rest.
      .setAngle(-9 * (1 - f.travel))
      .setAlpha(f.cardAlpha);
    back.setVisible(f.side === "back").setScale(Math.max(0.001, f.turnScaleX), 1);
    face.setVisible(f.side === "face").setScale(Math.max(0.001, f.turnScaleX), 1);
    head.setAlpha(f.headingAlpha);
    const heading = (f.turned ? spotlight.tag : spotlight.heading).toUpperCase();
    if (headText.text !== heading) {
      headText.setText(heading);
      plateHead();
    }
    // The plate comes in with the card; the line only once the face is up.
    words.setAlpha(f.headingAlpha);
    lineText.setAlpha(f.textAlpha);
    turnPrompt.setVisible(!f.turned);
    onPrompt.setVisible(f.turned);
    inspectable = cardSpotlightInspectable(spotlight, timing, elapsed);
    inspect.container.setVisible(inspectable).setAlpha(f.cardAlpha);
    // The hover popover shows the face, so the card registers for it only once it is face up and at rest.
    if (!hoverNoted && draw.cardId && f.turned && f.travel >= 1) {
      hoverNoted = true;
      noteHoverCardId(scene, draw.cardId, rect);
    }
  };
  pose(draw.elapsedMs);

  const hit = scene.add.zone(view.x, view.y, view.width, view.height).setOrigin(0).setInteractive();
  onTap(hit, () => draw.onPress(), `encounter-spotlight:${spotlight.key}`);
  root.add(hit);
  // The card's own press target over the whole-screen one, with the same tap key: a press that starts on the card and
  // lifts just off it is still one tap.
  const cardHit = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0).setInteractive();
  onTap(cardHit, () => draw.onPress(), `encounter-spotlight:${spotlight.key}`);
  root.add(cardHit);
  // Over both press targets: a press on it opens Inspect and neither turns the card nor sends it on.
  root.add(inspect.container);

  // Played out to its end, or, while it waits for a press, to the next place it rests (arrived facedown, or face up
  // with its words in); the redraw a press makes plays the rest.
  const end = encounterEndAt(timing, spotlight.faceUp);
  const turnAt = encounterTurnAt(timing);
  const until = Number.isFinite(end)
    ? end
    : spotlight.faceUp
      ? ENCOUNTER_ENTER_MS + 200
      : Number.isFinite(turnAt)
        ? turnAt + ENCOUNTER_TURN_MS + 200
        : ENCOUNTER_ENTER_MS + 200;
  const remaining = until - draw.elapsedMs;
  if (remaining > 0)
    scene.tweens.addCounter({
      from: draw.elapsedMs,
      to: until,
      duration: remaining,
      onUpdate: (tween) => {
        if (!root.scene) tween.stop();
        else pose(tween.getValue() ?? until);
      },
    });
  // The two prompts share a place: the wider one, so the pad's glyph lies on neither.
  const shown = turnPrompt.width > onPrompt.width ? turnPrompt : onPrompt;
  return {
    root,
    inspect,
    words,
    prompt: { x: cx - shown.width / 2, y: shown.y, width: shown.width, height: shown.height },
  };
}
