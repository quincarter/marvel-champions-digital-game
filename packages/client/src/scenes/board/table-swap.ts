/**
 * Switching the table to another layout: the old table fades away as a picture over the new one, then the new layout
 * plays its own way in (`TableLayout.enter`). Another pick partway drops what is still playing and starts from there.
 * With reduced motion only the fade plays.
 *
 * The picture is a DOM canvas over the game's own, because every object of the old table is gone once the new one is
 * drawn. It sits under the panels, and moves with the game's canvas while Table view holds that smaller
 * (`scenes/table-view/table-stage.ts`).
 */
import Phaser from "phaser";
import {
  currentTableLayout,
  keepTableLayout,
  loadTableLayout,
  tableLayoutEntry,
  useTableLayout,
} from "../../table-layouts/index.js";
import { markRenderDirty } from "../../ui/idle-render.js";
import type { BoardLayout } from "../../view/layout.js";

const FADE_MS = 260;
/** Every layout's way in is over by then (`TableLayout.enter`). */
const ENTRANCE_MS = 1500;
/** The `data-` name on the fading picture's box, which Table view moves along with the game's canvas. */
export const TABLE_PICTURE = "tablePicture";

export interface TableSwapHost {
  readonly scene: Phaser.Scene;
  /** The player asked for less motion: the fade only. */
  reducedMotion(): boolean;
  /** Draws the table afresh, with the layout in use now, and says how it was laid out. */
  draw(): BoardLayout | null;
}

export class TableSwap {
  readonly #host: TableSwapHost;
  #latest = 0;
  #old: TablePicture | null = null;
  /** Gives the table's camera back after the fade. */
  #leave: (() => void) | null = null;
  #finish: (() => void) | null = null;
  #enteredAt = 0;
  #waiting: (() => void) | null = null;
  /** Cuts the switch's sound short. */
  #hush: (() => void) | null = null;
  /** Called as the old table starts to go, by the sound's name; gives back the way to cut it short on a skip. */
  onCue: ((name: "layout-switch") => () => void) | null = null;

  constructor(host: TableSwapHost) {
    this.#host = host;
  }

  /** True while a switch can be seen. */
  get #playing(): boolean {
    return this.#old !== null || (this.#finish !== null && performance.now() - this.#enteredAt < ENTRANCE_MS);
  }

  /** Draws now, or once a switch under way is over: for what can wait (card art arriving), and would cut it short. */
  drawWhenStill(draw: () => void): void {
    if (this.#playing) this.#waiting = draw;
    else draw();
  }

  /** Once a frame: what has waited for a switch to be over. */
  update(): void {
    if (!this.#waiting || this.#playing) return;
    const draw = this.#waiting;
    this.#waiting = null;
    draw();
  }

  /** The table is about to be drawn, for whatever reason: the objects a way in moves are replaced, and nothing waits. */
  redrawn(): void {
    this.#waiting = null;
    // A way in cut short takes its sound along; a fade goes on over the new drawing, and so does its sound.
    if (this.#finish) this.#silence();
    this.#endEntrance();
  }

  /** Puts the saved layout on the table; resolves once its way in has begun, or once a later pick took over. */
  async to(saved: string | null): Promise<void> {
    const pick = ++this.#latest;
    const stale = (): boolean => pick !== this.#latest;
    this.settle();
    // A saved layout still on its way from when the game opened must not land after this one.
    keepTableLayout();
    const { scene } = this.#host;
    const entry = tableLayoutEntry(saved);
    // Its code first, so the old table stays live however long that takes, and the swap itself falls within one frame.
    // Code that cannot be fetched leaves the table as it is: Classic stands in only when a game opens.
    const loaded = await loadTableLayout(entry);
    if (stale() || !loaded || currentTableLayout() === loaded) return;
    // A table where nothing moves is drawn only now and then (`ui/idle-render.ts`): the switch starts on the next
    // frame.
    markRenderDirty();
    await new Promise<void>((resolve) => scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()));
    if (stale()) return;
    const old = pictureOf(scene.game.canvas);
    useTableLayout(entry.id, loaded);
    this.#old = old;
    const layout = this.#host.draw();
    const reduced = this.#host.reducedMotion();
    if (!reduced) {
      this.#hush = this.onCue?.("layout-switch") ?? null;
      // Nothing of the new table shows through the old one, which fades to the bare screen: the new one comes in after.
      old.box.style.background = String(scene.game.config.backgroundColor.rgba);
      // The panels that belong to the table (the log) are as clear as its camera: they go with the old table, not when
      // the new one's way in starts them from nothing.
      const camera = scene.cameras.main;
      const leave = scene.tweens.add({ targets: camera, alpha: 0, duration: FADE_MS, ease: "Quad.easeIn" });
      this.#leave = () => {
        leave.remove();
        camera.setAlpha(1);
      };
    }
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
    if (stale() || this.#old !== old) return;
    this.#clearFade();
    this.#enteredAt = performance.now();
    if (!reduced && layout) this.#finish = currentTableLayout().enter?.(scene, layout) ?? null;
  }

  /** Ends whatever is still playing, with the table in place. */
  settle(): void {
    this.#silence();
    this.#clearFade();
    this.#endEntrance();
  }

  #clearFade(): void {
    this.#old?.box.remove();
    this.#old = null;
    this.#leave?.();
    this.#leave = null;
  }

  /** Nothing where the sound has already ended. */
  #silence(): void {
    this.#hush?.();
    this.#hush = null;
  }

  #endEntrance(): void {
    const finish = this.#finish;
    this.#finish = null;
    finish?.();
  }

  /** The table closes: nothing under way may touch it again. */
  stop(): void {
    this.#latest++;
    this.#waiting = null;
    this.settle();
  }
}

interface TablePicture {
  /** Stands exactly where the game's canvas does, and moves with it (`TABLE_PICTURE`). */
  readonly box: HTMLElement;
  /** What fades, within it. */
  readonly canvas: HTMLCanvasElement;
}

/**
 * What the game's canvas shows now, laid exactly over it. Only right after a frame was drawn: WebGL clears it later.
 */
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
