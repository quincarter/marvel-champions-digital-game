/**
 * Switching the table to another layout: the old table fades away as a picture over the new one, then the new layout
 * plays its own way in (`TableLayout.enter`). Another pick partway drops what is still playing and starts from there.
 * With reduced motion only the fade plays.
 *
 * Until it is over the picture's box takes every press: one ends the switch with the table in place and does nothing
 * else. A key or a pad button is ended the same way by its owner (`press`).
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
  tableLayoutInUse,
  useTableLayout,
} from "../../table-layouts/index.js";
import type { TableEntrance, TableParts } from "../../table-layouts/table-layout.js";
import { markRenderDirty } from "../../ui/idle-render.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import type { LayoutOptionValues } from "../../settings.js";
import { TableSlide, type SlideAhead, type SlidTable } from "./table-slide.js";

const FADE_MS = 260;
/** Every layout's way in is over by then, and most say when theirs is (`TableLayout.enter`). */
const ENTRANCE_MS = 1500;
/** The `data-` name on the fading picture's box, which Table view moves along with the game's canvas. */
export const TABLE_PICTURE = "tablePicture";
/** What a press on the box would otherwise reach: the game listens to the mouse and touch ones on the window. */
const PRESSES = ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart", "touchend", "click", "wheel"];

export interface TableSwapHost {
  readonly scene: Phaser.Scene;
  /** The player asked for less motion: the fade only. */
  reducedMotion(): boolean;
  /** Draws the table afresh, with the layout in use now. */
  draw(): void;
  /** Draws the table again, with nothing over it told: once a way in is over. */
  redraw(): void;
  /** The table as last drawn: how it was laid out, and what it put down (`TableLayout.enter`). */
  drawn():
    | ({ readonly layout: BoardLayout; readonly parts: TableParts } & Pick<
        SlidTable,
        "sideCards" | "grouped" | "above"
      >)
    | null;
  /** What the player set on the layout in use. */
  options?(): LayoutOptionValues;
  /** The cards in play that glide along with a slide are put where they are going. */
  endGlide?(): void;
}

export class TableSwap {
  readonly #host: TableSwapHost;
  #latest = 0;
  /** How often the table has closed, so that nothing started on one opens onto the next. */
  #stops = 0;
  #old: { readonly box: HTMLElement } | null = null;
  /** The old table's picture is still going. After that its box stays, empty, while the new table comes in. */
  #fading = false;
  /** The box taking the presses, until it is gone from the page. */
  #box: HTMLElement | null = null;
  /** Gives the table's camera back after the fade. */
  #leave: (() => void) | null = null;
  #finish: TableEntrance | null = null;
  #enteredAt = 0;
  #lasts = ENTRANCE_MS;
  #waiting: (() => void) | null = null;
  /** Asks again for a layout that could not be fetched, once there is a connection. */
  #online: (() => void) | null = null;
  readonly #slide = new TableSlide();
  /** Cuts the sound of the switch or the slide short. */
  #hush: (() => void) | null = null;
  /** Called as a switch or a slide begins, by the sound's name; gives back the way to cut it short on a skip. */
  onCue: ((name: "layout-switch" | "mat-ends-swap") => () => void) | null = null;

  constructor(host: TableSwapHost) {
    this.#host = host;
  }

  /** A hidden tab or a paused table has no frames to move in: the switch ends there and then. */
  readonly #away = (): void => this.settle();
  readonly #hidden = (): void => {
    if (globalThis.document?.hidden) this.settle();
  };

  /** True while a switch can be seen. */
  get #playing(): boolean {
    if (this.#fading || this.#slide.running) return true;
    return this.#finish !== null && performance.now() - this.#enteredAt < this.#lasts;
  }

  /** Draws now, or once a switch under way is over: for what can wait (card art arriving), and would cut it short. */
  drawWhenStill(draw: () => void): void {
    if (this.#playing) this.#waiting = draw;
    else draw();
  }

  /** A press while a switch can be seen ends it. True where it did: the press is spent on that. */
  press(): boolean {
    if (!this.#playing) return false;
    this.settle();
    return true;
  }

  /** Once a frame: the box goes when the switch is over, and what has waited for that is done. */
  update(): void {
    if (this.#slide.running) {
      this.#slide.pose();
      markRenderDirty();
    }
    if ((this.#old || this.#finish) && !this.#playing) this.#over();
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

  /** Nothing slides: another motion has the table, or the player asked for less. */
  get #still(): boolean {
    return this.#fading || this.#finish !== null || this.#host.reducedMotion();
  }

  #optionsNow(): Pick<SlidTable, "options"> {
    const options = this.#host.options?.();
    return options ? { options } : {};
  }

  /** What the table about to be drawn as `layout` sets sliding. */
  ahead(layout: BoardLayout): SlideAhead {
    return this.#slide.ahead({ id: tableLayoutInUse(), layout, ...this.#optionsNow() }, this.#still);
  }

  /**
   * The table has just been drawn, its cards at `cards`. Where the player has changed one of the layout's own options
   * that moves them (`table-slide.ts`), they slide to their places; a press ends that as it ends a switch.
   */
  drawn(cards: ReadonlyMap<string, Rect>): void {
    const drawn = this.#host.drawn();
    if (!drawn) return;
    const slides = this.#slide.drawn({ id: tableLayoutInUse(), ...this.#optionsNow(), ...drawn, cards }, this.#still);
    if (!slides) return;
    // Only the box is wanted: the table itself is what moves.
    const box = boxOver(this.#host.scene.game.canvas);
    this.#old?.box.remove();
    this.#old = { box };
    this.#shield(box);
    markRenderDirty();
    // Changed back before it was down: the sound starts over with it.
    this.#silence();
    if (slides === "mat") this.#hush = this.onCue?.("mat-ends-swap") ?? null;
  }

  /**
   * `open` puts a teammate's table where yours is: the layout in use may wipe or slide it in (`opensPeek`). A press ends
   * that as it ends a switch.
   */
  async peek(open: () => void): Promise<void> {
    const layout = currentTableLayout();
    if (!layout.opensPeek || this.#playing || this.#host.reducedMotion()) return open();
    const pick = this.#latest;
    const stops = this.#stops;
    const { scene } = this.#host;
    markRenderDirty();
    await new Promise<void>((resolve) => scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()));
    if (stops !== this.#stops) return;
    // A layout picked meanwhile: nothing to play.
    if (pick !== this.#latest) return open();
    this.settle();
    const old = pictureOf(scene.game.canvas);
    open();
    const drawn = this.#host.drawn();
    if (!drawn) return old.box.remove();
    this.#old = old;
    this.#shield(old.box);
    this.#enteredAt = performance.now();
    this.#finish = layout.opensPeek({ scene, ...drawn, picture: old.canvas });
    this.#lasts = this.#finish.durationMs ?? ENTRANCE_MS;
    markRenderDirty();
  }

  #forgetOnline(): void {
    if (this.#online) globalThis.removeEventListener?.("online", this.#online);
    this.#online = null;
  }

  /** Puts the saved layout on the table; resolves once its way in has begun, or once a later pick took over. */
  async to(saved: string | null): Promise<void> {
    const pick = ++this.#latest;
    const stale = (): boolean => pick !== this.#latest;
    this.#forgetOnline();
    this.settle();
    // A saved layout still on its way from when the game opened must not land after this one.
    keepTableLayout();
    const { scene } = this.#host;
    const entry = tableLayoutEntry(saved);
    // Picked again, or saved again by another device: it is on the table, and does not come in twice.
    if (entry.id === tableLayoutInUse()) return;
    // Its code first, so the old table stays live however long that takes, and the swap itself falls within one frame.
    // Code that cannot be fetched leaves the table as it is: Classic stands in only when a game opens.
    // What its ground needs comes with it, so that the mats are drawn with the table and not after it.
    const loaded = await loadTableLayout(entry, async (layout) => layout.prepare?.());
    if (!loaded && !stale()) {
      // Asked for by another device while this one was offline, nobody would pick it here again.
      this.#online = () => void this.to(saved);
      globalThis.addEventListener?.("online", this.#online, { once: true });
    }
    if (stale() || !loaded || currentTableLayout() === loaded) return;
    // A table where nothing moves is drawn only now and then (`ui/idle-render.ts`): the switch starts on the next
    // frame.
    markRenderDirty();
    await new Promise<void>((resolve) => scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()));
    if (stale()) return;
    // A slide may have begun while this waited.
    this.settle();
    const old = pictureOf(scene.game.canvas);
    useTableLayout(entry.id, loaded);
    this.#old = old;
    this.#fading = true;
    this.#shield(old.box);
    this.#host.draw();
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
    this.#fading = false;
    this.#clearFade();
    // What arrived while the old table was going (card art, at this table's sizes) is on the table as it comes in.
    this.#waiting?.();
    this.#enteredAt = performance.now();
    const drawn = this.#host.drawn();
    const entrance = !reduced && drawn ? currentTableLayout().enter?.(scene, drawn.layout, drawn.parts) : undefined;
    this.#finish = entrance ?? null;
    this.#lasts = entrance?.durationMs ?? ENTRANCE_MS;
    if (!this.#finish) return this.#over();
    // The picture is gone; its box stays while the new table comes in.
    old.canvas.remove();
    old.box.style.background = "";
  }

  /** Ends whatever is still playing, with the table in place. */
  settle(): void {
    this.#silence();
    this.#over();
  }

  /** Over in its own time, or ended by `settle`: only then is its sound cut short. */
  #over(): void {
    this.#old?.box.remove();
    this.#land();
  }

  /**
   * The new table in place. A way in or a slide that is ended here leaves the table to be drawn once more: what was in
   * a tween of its own when it was posed (a notice sliding in, a tag growing) would otherwise stay part way, and a row
   * that coasted on under a slide would be put back where it was.
   */
  #land(): void {
    const moved = this.#finish !== null || this.#slide.active;
    if (this.#slide.glides) this.#host.endGlide?.();
    this.#end();
    if (!moved) return;
    // Anything that waited for the switch to be over is that same draw.
    const draw = this.#waiting ?? (() => this.#host.redraw());
    this.#waiting = null;
    draw();
  }

  /** Ends the fade and the way in, whatever becomes of the box. */
  #end(): void {
    this.#old = null;
    this.#fading = false;
    this.#host.scene.events?.off("pause", this.#away);
    this.#host.scene.events?.off("sleep", this.#away);
    globalThis.document?.removeEventListener("visibilitychange", this.#hidden);
    this.#clearFade();
    this.#slide.end();
    this.#endEntrance();
  }

  #clearFade(): void {
    this.#leave?.();
    this.#leave = null;
  }

  #shield(box: HTMLElement): void {
    this.#box = box;
    box.style.pointerEvents = "auto";
    // A release belongs to whoever saw the press: one begun before the box came up is let through.
    let pressed = false;
    const spend = (event: Event): void => {
      if (event.type === "pointerdown" || event.type === "mousedown" || event.type === "touchstart") pressed = true;
      else if (event.type !== "wheel" && !pressed) return;
      event.stopPropagation();
      if (event.type === "wheel") this.settle();
      if (event.type !== "pointerdown") return;
      // The new table shows at once, however long the press is held.
      box.replaceChildren();
      box.style.background = "";
      // The box stays until the press lifts, so that its release and its mouse echo land here too.
      const lifted = (): void => {
        removeEventListener("pointerup", lifted, true);
        removeEventListener("pointercancel", lifted, true);
        setTimeout(() => box.remove());
      };
      addEventListener("pointerup", lifted, true);
      addEventListener("pointercancel", lifted, true);
      // A box still held from an earlier change ends nothing but itself.
      if (this.#box !== box) return;
      this.#silence();
      this.#land();
    };
    for (const type of PRESSES) box.addEventListener(type, spend, { passive: true });
    this.#host.scene.events?.on("pause", this.#away);
    this.#host.scene.events?.on("sleep", this.#away);
    globalThis.document?.addEventListener("visibilitychange", this.#hidden);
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
    this.#stops++;
    this.#forgetOnline();
    this.#waiting = null;
    this.#box?.remove();
    this.#silence();
    this.#end();
    this.#slide.reset();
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
  const box = boxOver(game);
  box.append(canvas);
  return { box, canvas };
}

/** An empty box standing exactly over the game's canvas, taking no press yet. */
function boxOver(game: HTMLCanvasElement): HTMLElement {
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
  game.after(box);
  return box;
}
