/**
 * The overlay's backdrop (Your stats over Settings or Pause, mounted by the scene): the title wallpaper over the whole
 * screen under a wash of the ground, lightest at the top and nearly solid at the foot, drawn on the canvas behind the panel.
 * The panel is clear over it; the tiles and rows are opaque, so it shows around them and under the tabs. The screen (the
 * routed page) draws the same in the DOM (`views/player-stats/mc-player-stats-route/stats-backdrop.ts`); the picture and
 * the wash are chosen in one place (`player-stats-art.ts`).
 */
import type Phaser from "phaser";
import { surface } from "../tokens.js";
import { drawPicture } from "../ui/campaign-chrome.js";
import type { TitleArt } from "../art/title-art.js";
import { ART_FOCUS_Y, WASH_FOOT, WASH_TOP, pickStatsArt } from "./player-stats-art.js";

export class StatsBackdrop {
  readonly #scene: Phaser.Scene;
  /** This visit's backdrop, picked once per open so a redraw keeps it. */
  readonly #art: TitleArt | null;
  #objects: Phaser.GameObjects.GameObject[] = [];
  #drawn: string | null = null;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
    this.#art = pickStatsArt({ width: scene.scale.width, height: scene.scale.height });
  }

  /** The picture's texture key as drawn, or null while it loads (e2e reads it). */
  get drawn(): string | null {
    return this.#drawn;
  }

  /** Draws it again at the screen's size; `onLoaded` is called once the picture has loaded (draw again then). */
  draw(onLoaded: () => void): void {
    for (const object of this.#objects) object.destroy();
    this.#objects = [];
    const scene = this.#scene;
    const { width, height } = scene.scale.gameSize;
    this.#objects.push(scene.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0).setDepth(-3));
    const picture = drawPicture(scene, this.#art, { x: 0, y: 0, width, height }, onLoaded, {
      focusY: ART_FOCUS_Y,
      scaleToSlot: true,
    });
    this.#drawn = picture?.texture.key ?? null;
    if (!picture) return;
    this.#objects.push(picture.setDepth(-2));
    const wash = scene.add.graphics().setDepth(-1);
    this.#objects.push(wash);
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const top = Math.round((height * i) / steps);
      wash
        .fillStyle(surface.paper.hex, WASH_TOP + ((WASH_FOOT - WASH_TOP) * i) / (steps - 1))
        // Whole-pixel strips that meet without overlapping: an overlap doubles the wash into a visible line.
        .fillRect(0, top, width, Math.round((height * (i + 1)) / steps) - top);
    }
  }
}
