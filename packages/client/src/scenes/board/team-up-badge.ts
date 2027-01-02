/**
 * The Team-Up ring: the pair's closeup in a circle with an accent ring, on the hero panel of each seat providing one
 * of the pair's characters while the Team-Up is present (both in play in any form). Solid when Team-Up cards can be
 * played (both showing the side the keyword names), quiet (dashed, desaturated, same size and place) when not. Hovering
 * shows "Team-Up active: Gambit and Rogue" (or "Team-Up: Gambit and Rogue (needs Rogue in hero form)") under it; a
 * click or tap opens the Team-Up panel (`scenes/team-up-info.ts`), and so does the Board's T key (`scenes/board.ts`),
 * the keyboard route to it.
 *
 * Drawn fresh with every board redraw like everything else on the table; which label is open lives on the scene.
 */
import type Phaser from "phaser";
import { ensurePictureLoaded, type Picture } from "../../art/pictures.js";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { ringLabel, teamUpBlurbFor, type TeamUpNeed, type TeamUpWaiting } from "../../view/team-up-model.js";
import { textStyle } from "../../ui/theme.js";
import { fitWrapped } from "../../ui/widgets.js";
import { badgeLabelRect, type BadgeSlot } from "../../view/team-up-layout.js";
import { addRoundPicture } from "../../art/baked-badge.js";
import type { Rect } from "../../view/layout.js";
import { SEAT_BLURB_HEIGHT } from "../../view/team-layout.js";
import { onTap } from "../../ui/tap.js";

export interface TeamUpBadge {
  readonly key: string;
  /** "Gambit and Rogue". */
  readonly label: string;
  readonly picture: Picture;
  /** The engine lets the pair's Team-Up cards be played. Not: a quiet ring. */
  readonly playable: boolean;
  /** Who of the pair must change form, for the hover label. */
  readonly needs: readonly TeamUpNeed[];
}

/**
 * What every ring on a draw shares; `hoverId` is a ring's slot key (a pair on a panel), `onOpen` gets the pair's key.
 */
export interface RingOptions {
  readonly hoverId: string | null;
  /** Mouse hover, remembered so a redraw keeps the label (the ring shows and hides it itself; no redraw). */
  readonly onHover: (id: string | null) => void;
  /** A click or tap: open that Team-Up's panel. */
  readonly onOpen: (pairKey: string) => void;
  /** Redraw once a closeup that was still loading arrives. */
  readonly onReady: () => void;
  /**
   * Reports where a ring's pair can be focused by keyboard (the first ring of each pair); the board draws its focus
   * ring there.
   */
  readonly onFocusRect?: (pairKey: string, rect: Rect) => void;
}

/** The rings for the board's panels: which pairs each seat provides, and how to draw them. */
export interface TeamUpRings extends RingOptions {
  readonly byPlayer: ReadonlyMap<string, readonly TeamUpBadge[]>;
  /** Seats whose identity holds a present pair up by showing another side: they carry the yellow blurb. */
  readonly waiting: ReadonlyMap<string, TeamUpWaiting>;
  readonly smallScreen: boolean;
}

const RING_WIDTH = 3;
const LABEL_DEPTH = 900;

/**
 * The closeup alone, in a circle on an ink ground, with the accent ring: what a ring is made of. Nothing is
 * interactive; `onReady` fires once a closeup still loading arrives.
 */
function drawRingImage(
  scene: Phaser.Scene,
  slot: BadgeSlot,
  picture: Picture,
  onReady: () => void,
  quiet = false,
): void {
  const ground = scene.add.graphics();
  // The quiet ring fades its picture over paper, not ink: faded over ink it read as a black disc (#365).
  ground.fillStyle(quiet ? surface.paper.hex : surface.ink.hex, 1).fillCircle(slot.cx, slot.cy, slot.radius);
  const key = ensurePictureLoaded(scene, picture, onReady);
  if (key) {
    const image = addRoundPicture(scene, {
      key,
      x: slot.cx - slot.radius,
      y: slot.cy - slot.radius,
      diameter: slot.radius * 2,
    });
    // The quiet state is greyed and lightly faded, and its ring dashed: shape differs, never color alone. The picture
    // must still read as the pair, so the fade stays light.
    if (quiet) image.setTint(0xd0d0d0).setAlpha(0.8);
  }
  const ring = scene.add.graphics();
  ring.lineStyle(RING_WIDTH, accent.heroRed.hex, quiet ? 0.75 : 1);
  if (quiet) strokeDashedCircle(ring, slot.cx, slot.cy, slot.radius - RING_WIDTH / 2);
  else ring.strokeCircle(slot.cx, slot.cy, slot.radius - RING_WIDTH / 2);
}

/** A circle drawn as evenly spaced arcs with gaps: the quiet ring, the same size and place as the solid one. */
function strokeDashedCircle(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number): void {
  const dashes = 12;
  const step = (Math.PI * 2) / dashes;
  for (let i = 0; i < dashes; i++) {
    g.beginPath();
    g.arc(cx, cy, r, i * step, i * step + step * 0.58);
    g.strokePath();
  }
}

/**
 * The caution-yellow blurb ("Team-Up: needs hero form") for a seat showing another side than the one a present pair
 * names. A chip in the app's caution yellow with ink text on one line: the short wording ("Team-Up:
 * hero form") when the full sentence does not fit, then two lines in a very narrow chip, never clipped.
 * Returns the height it took.
 */
export function drawTeamUpBlurb(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  need: TeamUpNeed,
  dim = 1,
): number {
  const inner = Math.max(40, width - 10);
  const style = textStyle(typeRole.label, surface.ink.hex, dim);
  // No tracking: the blurb is a sentence in a narrow chip, and the fit must not be fooled by letter spacing.
  const text = scene.add.text(x + 5, y + 3, "X", style).setLetterSpacing(0);
  text.setText(teamUpBlurbFor((candidate) => (text.setText(candidate.toUpperCase()), text.width <= inner), need));
  text.setText(text.text.toUpperCase());
  // The narrow hero panel (about 80px of text) cannot hold even the short wording on one line at a readable size: it
  // wraps to two lines there, a word at a time (`fitWrapped`), rather than clip with an ellipsis.
  text.setFontSize(typeRole.label.size);
  if (text.width > inner) fitWrapped(text, inner, 2, typeRole.label.size);
  const height = Math.ceil(text.height) + 6;
  const chip = scene.add.graphics();
  chip.fillStyle(signal.caution.hex, dim).fillRect(x, y, width, height);
  chip.lineStyle(2, surface.ink.hex, dim).strokeRect(x, y, width, height);
  // Behind its own text, in front of whatever it overlaps.
  scene.children.moveBelow(chip, text);
  return height;
}

/**
 * The blurb on a row of Other heroes: always one line, `SEAT_BLURB_HEIGHT` tall. `besideRing`: the pair's ring is next
 * to the row (a pair with no picture has none), so a narrow one may leave "Team-Up" out.
 */
export function drawTeamUpRowBlurb(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  need: TeamUpNeed,
  besideRing: boolean,
  dim = 1,
): void {
  const text = rowBlurbText(scene, dim).setPosition(x + 5, y + SEAT_BLURB_HEIGHT / 2);
  const words = teamUpBlurbFor(
    (candidate) => (text.setText(candidate.toUpperCase()), text.width <= width - 10),
    need,
    besideRing,
  );
  text.setText(words.toUpperCase());
  const chip = scene.add.graphics();
  chip.fillStyle(signal.caution.hex, dim).fillRect(x, y, width, SEAT_BLURB_HEIGHT);
  chip.lineStyle(2, surface.ink.hex, dim).strokeRect(x, y, width, SEAT_BLURB_HEIGHT);
  scene.children.moveBelow(chip, text);
}

/** The narrowest `drawTeamUpRowBlurb` can be: its shortest wording, in the language that is on. */
export function teamUpRowBlurbMinWidth(scene: Phaser.Scene, need: TeamUpNeed, besideRing: boolean): number {
  const text = rowBlurbText(scene, 1).setText(teamUpBlurbFor(() => false, need, besideRing).toUpperCase());
  const width = Math.ceil(text.width) + 10;
  text.destroy();
  return width;
}

const rowBlurbText = (scene: Phaser.Scene, dim: number): Phaser.GameObjects.Text =>
  scene.add
    .text(0, 0, "X", textStyle(typeRole.label, surface.ink.hex, dim))
    .setLetterSpacing(0)
    .setOrigin(0, 0.5);

/**
 * One ring: the closeup in a circle with the accent ring, a hover label, and a click target. The label is always
 * built and only shown or hidden: a hover must never redraw the board, because the redraw rebuilds this very hit
 * zone, and a click that follows the hover instantly would land on the destroyed one.
 */
export function drawTeamUpRing(scene: Phaser.Scene, slot: BadgeSlot, badge: TeamUpBadge, options: RingOptions): void {
  const viewport = scene.scale.gameSize;
  drawRingImage(scene, slot, badge.picture, options.onReady, !badge.playable);
  const text = scene.add
    .text(0, 0, ringLabel(badge), textStyle(typeRole.label, surface.paper.hex))
    .setPadding(8, 5, 8, 5)
    .setName(`teamUpRingLabel:${slot.key}`)
    .setDepth(LABEL_DEPTH + 1);
  // Two long names, both waiting, can outgrow a narrow window: 4px clear at each side, and the padding.
  if (text.width > viewport.width - 8) text.setWordWrapWidth(viewport.width - 24);
  const rect = badgeLabelRect(slot, { width: text.width, height: text.height }, viewport);
  text.setPosition(rect.x, rect.y);
  const plate = scene.add
    .graphics()
    .setDepth(LABEL_DEPTH)
    .fillStyle(surface.ink.hex, 1)
    .fillRect(rect.x, rect.y, rect.width, rect.height)
    .lineStyle(2, surface.paper.hex, 1)
    .strokeRect(rect.x, rect.y, rect.width, rect.height);
  const showLabel = (visible: boolean): void => {
    text.setVisible(visible);
    plate.setVisible(visible);
  };
  showLabel(options.hoverId === slot.key);

  const hit = Math.max(slot.radius * 2, 32);
  options.onFocusRect?.(badge.key, {
    x: slot.cx - slot.radius - 2,
    y: slot.cy - slot.radius - 2,
    width: slot.radius * 2 + 4,
    height: slot.radius * 2 + 4,
  });
  const zone = scene.add
    .zone(slot.cx - hit / 2, slot.cy - hit / 2, hit, hit)
    .setOrigin(0, 0)
    // Named so `__mcBoardDebug.teamUpRings` (dev e2e hook) can find each ring's click target on the display list.
    .setName(`teamUpRing:${slot.key}`)
    .setInteractive({ useHandCursor: true });
  // A tap, not the press: a swipe or scroll that starts on the ring opens nothing.
  onTap(
    zone,
    () => {
      showLabel(false);
      options.onOpen(badge.key);
    },
    `teamUpRing:${slot.key}`,
  );
  zone
    .on("pointerover", (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) return;
      showLabel(true);
      options.onHover(slot.key);
    })
    .on("pointerout", () => {
      showLabel(false);
      options.onHover(null);
    });
}
