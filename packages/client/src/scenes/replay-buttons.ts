/**
 * The replay bar's buttons (`scenes/replay-transport.ts`): an icon or a short word in the design's button panel, a pointer
 * cursor, and a tap that fires on release. On an upright phone's tables of loose cards they are the rounded ones those
 * tables' design draws (#659).
 */
import type Phaser from "phaser";
import { onTap, tapId } from "../ui/tap.js";
import { markColor, skin, textStyle, type WidgetKind } from "../ui/theme.js";
import { fitTight, paintPanel } from "../ui/widgets.js";
import { surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";

export type IconId =
  | "play"
  | "pause"
  | "back"
  | "forward"
  | "prevMoment"
  | "nextMoment"
  | "start"
  | "end"
  | "up"
  | "down"
  | "inspect";

function triangle(g: Phaser.GameObjects.Graphics, cx: number, cy: number, size: number, dir: 1 | -1): void {
  g.fillTriangle(cx - dir * size * 0.6, cy - size, cx - dir * size * 0.6, cy + size, cx + dir * size * 0.8, cy);
}

function paintIcon(g: Phaser.GameObjects.Graphics, icon: IconId, rect: Rect, color: number, alpha: number): void {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2 - 2;
  const s = Math.min(rect.width, rect.height) * 0.2;
  g.fillStyle(color, alpha);
  switch (icon) {
    case "play":
      triangle(g, cx, cy, s * 1.25, 1);
      break;
    case "pause":
      g.fillRect(cx - s * 0.95, cy - s * 1.1, s * 0.7, s * 2.2);
      g.fillRect(cx + s * 0.25, cy - s * 1.1, s * 0.7, s * 2.2);
      break;
    case "back":
      triangle(g, cx, cy, s, -1);
      break;
    case "forward":
      triangle(g, cx, cy, s, 1);
      break;
    case "prevMoment":
      triangle(g, cx - s * 0.7, cy, s * 0.85, -1);
      triangle(g, cx + s * 0.7, cy, s * 0.85, -1);
      break;
    case "nextMoment":
      triangle(g, cx - s * 0.7, cy, s * 0.85, 1);
      triangle(g, cx + s * 0.7, cy, s * 0.85, 1);
      break;
    case "up":
      g.fillTriangle(cx - s * 1.1, cy + s * 0.7, cx + s * 1.1, cy + s * 0.7, cx, cy - s * 0.9);
      break;
    case "down":
      g.fillTriangle(cx - s * 1.1, cy - s * 0.7, cx + s * 1.1, cy - s * 0.7, cx, cy + s * 0.9);
      break;
    case "start":
      g.fillRect(cx - s * 1.3, cy - s, s * 0.45, s * 2);
      triangle(g, cx + s * 0.3, cy, s, -1);
      break;
    case "end":
      g.fillRect(cx + s * 0.85, cy - s, s * 0.45, s * 2);
      triangle(g, cx - s * 0.3, cy, s, 1);
      break;
    case "inspect": {
      // A magnifier: a ring, and its handle down to the right.
      const r = s * 0.85;
      const lx = cx - s * 0.3;
      const ly = cy - s * 0.3;
      g.lineStyle(Math.max(2, s * 0.32), color, alpha).strokeCircle(lx, ly, r);
      g.lineStyle(Math.max(2.5, s * 0.42), color, alpha);
      g.lineBetween(lx + r * 0.72, ly + r * 0.72, lx + r * 1.9, ly + r * 1.9);
      break;
    }
  }
}

export interface ReplayButtonOptions {
  readonly rect: Rect;
  readonly kind: WidgetKind;
  /** What it shows: a shape, or a word (rounded buttons only; the other layouts' words are `McButton`s). */
  readonly face: { readonly icon: IconId } | { readonly word: string };
  readonly enabled: boolean;
  readonly rounded: boolean;
  readonly id: string;
  readonly activate: () => void;
  /** The pointer came over it, or left it. */
  readonly onTip?: (over: boolean) => void;
}

const RADIUS = 7;

export class ReplayButton {
  readonly #g: Phaser.GameObjects.Graphics;
  readonly #zone: Phaser.GameObjects.Zone;
  readonly #text: Phaser.GameObjects.Text | null;
  readonly #options: ReplayButtonOptions;
  #hovered = false;

  constructor(scene: Phaser.Scene, options: ReplayButtonOptions) {
    this.#options = options;
    const { rect, face, enabled, id, activate, onTip } = options;
    this.#g = scene.add.graphics();
    this.#text =
      "word" in face
        ? scene.add
            .text(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
              face.word,
              textStyle({ ...typeRole.rowTitle, size: 13 }, surface.paperOnInk.hex),
            )
            .setOrigin(0.5, 0.5)
        : null;
    if (this.#text) fitTight(this.#text, rect.width - 8, 13);
    this.#zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: enabled });
    this.#zone.on("pointerover", () => {
      this.#hovered = true;
      this.#paint();
      onTip?.(true);
    });
    this.#zone.on("pointerout", () => {
      this.#hovered = false;
      this.#paint();
      onTip?.(false);
    });
    onTap(this.#zone, () => (enabled ? activate() : undefined), tapId("replay", rect, id));
    this.#paint();
  }

  #paint(): void {
    const { rect, kind, face, enabled, rounded } = this.#options;
    const state = !enabled ? "unavailable" : this.#hovered ? "hover" : "rest";
    const s = skin(kind, state);
    this.#g.clear();
    if (rounded) {
      const { x, y, width, height } = rect;
      const main = enabled && kind === "primary";
      const lit = main || state === "hover";
      this.#g.fillStyle(lit ? s.fill : surface.paperOnInk.hex, lit ? 1 : 0.1);
      this.#g.fillRoundedRect(x, y, width, height, RADIUS);
      this.#g.lineStyle(2, surface.paperOnInk.hex, main ? 1 : 0.35);
      this.#g.strokeRoundedRect(x + 1, y + 1, width - 2, height - 2, RADIUS);
    } else paintPanel(this.#g, rect, kind, state);
    const alpha = rounded ? (enabled ? 1 : 0.4) : s.textAlpha;
    if ("icon" in face) {
      paintIcon(this.#g, face.icon, rect, markColor(rounded ? surface.paperOnInk.hex : s.text), alpha);
    } else this.#text?.setAlpha(alpha);
  }

  destroy(): void {
    this.#g.destroy();
    this.#text?.destroy();
    this.#zone.destroy();
  }
}
