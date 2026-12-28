/**
 * The first turn's opening on the new tables (#659, `view/opening-turn.ts`). Its clock runs on frames, at most 50 ms
 * each, so a slow phone sees all of it; a press puts everything in place.
 */
import type Phaser from "phaser";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { addPressShield } from "../../ui/press-shield.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import { burstPose, buttonsPose, OPENING_TURN } from "../../view/opening-turn.js";

const DEPTH = { burst: 1150, shield: 1200 } as const;
const FRAME_CAP_MS = 50;
const POINTS = 16;

export interface OpeningWords {
  readonly title: string;
  readonly under: string;
}

interface Button {
  readonly object: Phaser.GameObjects.GameObject & { alpha: number; y: number; active: boolean };
  readonly alpha: number;
  readonly y: number;
}

export class OpeningTurn {
  /** Behind zero while the screen is still coming in. */
  #t: number;
  readonly #still: boolean;
  #burst: Phaser.GameObjects.Container | null = null;
  #shield: Phaser.GameObjects.Zone | null = null;
  #buttons: Button[] = [];

  constructor(waitMs: number, still: boolean) {
    this.#t = -waitMs;
    this.#still = still;
  }

  get done(): boolean {
    return this.#t >= (this.#still ? OPENING_TURN.still : OPENING_TURN.total);
  }

  /** Builds it on a table just drawn, whose action buttons are `buttons`, where it had got to. */
  draw(
    scene: Phaser.Scene,
    area: Rect,
    buttons: readonly Phaser.GameObjects.GameObject[],
    words: OpeningWords,
    skip: () => void,
  ): void {
    this.remove();
    this.#burst = drawBurst(scene, area, words);
    if (!this.#still) {
      this.#buttons = (buttons as unknown as Button["object"][])
        .filter((object) => typeof object.alpha === "number" && object.type !== "Zone")
        .map((object) => ({ object, alpha: object.alpha, y: object.y }));
      const { width, height } = scene.scale.gameSize;
      this.#shield = addPressShield(scene, { x: 0, y: 0, width, height }).setDepth(DEPTH.shield);
      onTap(this.#shield, skip, "opening-turn-skip");
    }
    this.#pose();
  }

  advance(delta: number): void {
    this.#t += Math.min(FRAME_CAP_MS, delta);
    this.#pose();
  }

  /** A press asked for it to end. True where the press is spent on that: not under reduced motion. */
  skip(): boolean {
    this.remove();
    return !this.#still;
  }

  /** Takes it all away, leaving the buttons in their places. */
  remove(): void {
    this.#burst?.destroy();
    this.#burst = null;
    this.#shield?.destroy();
    this.#shield = null;
    for (const { object, alpha, y } of this.#buttons) {
      if (!object.active) continue;
      object.alpha = alpha;
      object.y = y;
    }
    this.#buttons = [];
  }

  #pose(): void {
    const t = this.#t;
    if (this.#burst?.active) {
      const pose = this.#still ? { scale: 1, angle: -3, alpha: 1 } : t < 0 ? null : burstPose(t);
      this.#burst.setVisible(pose !== null);
      if (pose) this.#burst.setScale(pose.scale).setAngle(pose.angle).setAlpha(pose.alpha);
    }
    const { dy, alpha } = buttonsPose(Math.max(0, t));
    for (const button of this.#buttons) {
      if (!button.object.active) continue;
      button.object.alpha = button.alpha * alpha;
      button.object.y = button.y + dy;
    }
  }
}

/** A red star with the round in white and whose turn it is in yellow, about its own middle. */
function drawBurst(scene: Phaser.Scene, area: Rect, words: OpeningWords): Phaser.GameObjects.Container {
  const width = Math.min(600, area.width * 0.8, area.height * 0.9);
  const height = width * 0.65;
  const points = Array.from({ length: POINTS * 2 }, (_, i) => {
    const angle = (i / (POINTS * 2)) * Math.PI * 2;
    const reach = i % 2 === 0 ? 1 : 0.78;
    return { x: (Math.cos(angle) * reach * width) / 2, y: (Math.sin(angle) * reach * height) / 2 };
  });
  const star = scene.add.graphics();
  const outline = points as Phaser.Math.Vector2[];
  star.fillStyle(accent.heroRed.hex, 1).fillPoints(outline, true);
  star.lineStyle(5, surface.ink.hex, 1).strokePoints(outline, true, true);
  const line = (words: string, size: number, color: number, y: number): Phaser.GameObjects.Text => {
    const text = scene.add
      .text(0, y, words.toUpperCase(), textStyle({ ...typeRole.screenTitle, size }, color))
      .setOrigin(0.5);
    fitText(text, width * 0.66, size);
    return text;
  };
  const title = line(words.title, Math.round(width * 0.13), surface.paper.hex, -height * 0.07);
  const under = line(words.under, Math.round(width * 0.062), signal.caution.hex, height * 0.13);
  return scene.add
    .container(area.x + area.width / 2, area.y + area.height / 2, [star, title, under])
    .setDepth(DEPTH.burst)
    .setVisible(false);
}
