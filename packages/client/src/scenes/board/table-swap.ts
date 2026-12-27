/**
 * Switching the table to another layout: the old table fades away as a picture over the new one, then the new layout plays
 * its own way in (`TableLayout.enter`). Another pick partway drops what is still playing and starts from there. With
 * reduced motion only the fade plays.
 *
 * The picture is a DOM canvas over the game's own, because every object of the old table is gone once the new one is
 * drawn. It sits under the panels, and moves with the game's canvas while Table view holds that smaller
 * (`scenes/table-view/table-stage.ts`).
 */
import Phaser from "phaser";
import { chooseTableLayout, currentTableLayout, tableLayoutEntry } from "../../table-layouts/index.js";
import type { TableParts } from "../../table-layouts/table-layout.js";
import type { BoardLayout } from "../../view/layout.js";

const FADE_MS = 260;
/** The `data-` name on the fading picture's box, which Table view moves along with the game's canvas. */
export const TABLE_PICTURE = "tablePicture";

export interface TableSwapHost {
  readonly scene: Phaser.Scene;
  /** The player asked for less motion: the fade only. */
  reducedMotion(): boolean;
  /** Draws the table afresh, with the layout in use now. */
  draw(): void;
  /** The table as last drawn: how it was laid out, and what it put down (`TableLayout.enter`). */
  drawn(): { readonly layout: BoardLayout; readonly parts: TableParts } | null;
}

export class TableSwap {
  readonly #host: TableSwapHost;
  #latest = 0;
  #old: { readonly picture: TablePicture; readonly camera: Phaser.Cameras.Scene2D.Camera } | null = null;
  #finish: (() => void) | null = null;

  constructor(host: TableSwapHost) {
    this.#host = host;
  }

  /** Puts the saved layout on the table; resolves once its way in has begun, or once a later pick took over. */
  async to(saved: string | null): Promise<void> {
    const pick = ++this.#latest;
    const stale = (): boolean => pick !== this.#latest;
    this.settle();
    const { scene } = this.#host;
    const entry = tableLayoutEntry(saved);
    // Its code first, so the old table stays live however long that takes, and the swap itself falls within one frame.
    await entry.load().catch(() => null);
    if (stale()) return;
    await new Promise<void>((resolve) => scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()));
    if (stale()) return;
    const before = currentTableLayout();
    const old = pictureOf(scene.game.canvas);
    await chooseTableLayout(entry.id);
    if (stale() || currentTableLayout() === before) {
      old.box.remove();
      return;
    }
    const camera = scene.cameras.main;
    this.#old = { picture: old, camera };
    this.#host.draw();
    const reduced = this.#host.reducedMotion();
    // Nothing of the new table shows through the old one: it comes in after.
    if (!reduced) camera.setAlpha(0);
    const gone = old.canvas.animate(
      reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "scale(0.985)" },
          ],
      { duration: FADE_MS, easing: "ease-in", fill: "forwards" },
    );
    await gone.finished.catch(() => {});
    if (stale() || this.#old?.picture !== old) return;
    this.settle();
    const drawn = this.#host.drawn();
    if (!reduced && drawn) this.#finish = currentTableLayout().enter?.(scene, drawn.layout, drawn.parts) ?? null;
  }

  /** Ends whatever is still playing, with the table in place. */
  settle(): void {
    const old = this.#old;
    this.#old = null;
    old?.picture.box.remove();
    // The camera it began with: a table that is closing has let go of its own by now.
    old?.camera.setAlpha(1);
    this.endEntrance();
  }

  /** Ends the new table's way in: a redraw is about to replace the objects it moves. */
  endEntrance(): void {
    const finish = this.#finish;
    this.#finish = null;
    finish?.();
  }

  /** The table closes: nothing under way may touch it again. */
  stop(): void {
    this.#latest++;
    this.settle();
  }
}

interface TablePicture {
  /** Stands exactly where the game's canvas does, and moves with it (`TABLE_PICTURE`). */
  readonly box: HTMLElement;
  /** What fades, within it. */
  readonly canvas: HTMLCanvasElement;
}

/** What the game's canvas shows now, laid exactly over it. Only right after a frame was drawn: WebGL clears it later. */
function pictureOf(game: HTMLCanvasElement): TablePicture {
  const canvas = document.createElement("canvas");
  canvas.width = game.width;
  canvas.height = game.height;
  canvas.getContext("2d")?.drawImage(game, 0, 0);
  canvas.style.cssText = "display: block; width: 100%; height: 100%";
  const box = document.createElement("div");
  box.dataset[TABLE_PICTURE] = "";
  box.style.cssText = game.style.cssText;
  Object.assign(box.style, {
    position: "absolute",
    margin: "0",
    left: `${game.offsetLeft}px`,
    top: `${game.offsetTop}px`,
    width: `${game.offsetWidth}px`,
    height: `${game.offsetHeight}px`,
    pointerEvents: "none",
  });
  box.setAttribute("aria-hidden", "true");
  box.append(canvas);
  game.after(box);
  return { box, canvas };
}
