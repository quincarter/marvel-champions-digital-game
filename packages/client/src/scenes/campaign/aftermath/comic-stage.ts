/**
 * The Aftermath's comic page as DOM, in the stage the page leaves clear (`McAftermathComic.stage`). A routed page has no
 * canvas to draw into, so what the Phaser reader did there (`ui/comic-reader.ts`: `drawCinematicReaderStep`, its
 * `CinematicDriver` tweens and `SpotlightAutoPan`) is done here with the same camera plans (`comic-framing.ts`) and CSS /
 * Web Animations in place of tweens:
 *
 * - a beat on the same page **settles**: the picture slides and zooms from where it was to the new panel's framing (700 ms);
 * - a page turn **crossfades** (450 ms);
 * - once settled, a panel that overflows the stage keeps a slow **reveal** pan (3.2 s) to its far end;
 * - reduced motion cuts to the whole panel, contained, with none of it.
 *
 * The beat's lettering (caption, SFX, bubbles) waits for the camera to arrive, then goes over it (`comic-lettering.ts`).
 * One instance per visit; `show` is idempotent for a beat that is already up, so a redraw only lays out again.
 */
import { surface } from "../../../tokens.js";
import type { ComicReaderStepView } from "../../../view/comic-reader-model.js";
import type { Rect } from "../../../view/layout.js";
import { renderLettering } from "./comic-lettering.js";
import {
  beatKeyOf,
  cssTransformOf,
  lerpTransform,
  stageFramingOf,
  type ImageTransform,
  type StageFraming,
} from "./comic-framing.js";

const SETTLE_MS = 700;
const CROSSFADE_MS = 450;
const REVEAL_MS = 3200;
const EASING = "ease-in-out";

const INK = `#${surface.ink.hex.toString(16).padStart(6, "0")}`;
const PAPER = `#${surface.paper.hex.toString(16).padStart(6, "0")}`;

export interface ComicStageInput {
  readonly step: ComicReaderStepView;
  /** The page's art as the screen's picture leases hand it; null (or no `src`) for a page with no picture. */
  readonly picture: { readonly src: string | null; readonly retry?: string } | null;
  readonly reducedMotion: boolean;
}

interface Motion {
  readonly animation: Animation | null;
  readonly from: ImageTransform;
  readonly to: ImageTransform;
}

export class ComicStage {
  #stage: HTMLElement | null = null;
  #layer: HTMLElement | null = null;
  #content: HTMLElement | null = null;
  #win: HTMLElement | null = null;
  #img: HTMLImageElement | null = null;
  #leaving: HTMLElement | null = null;
  #file: string | null = null;
  #beat: string | null = null;
  #layout = "";
  #framing: StageFraming | null = null;
  /** Where the picture rests when nothing is moving it. */
  #at: ImageTransform | null = null;
  #motion: Motion | null = null;
  #fades: Animation[] = [];
  #settling = false;
  #placeholder = false;
  #input: ComicStageInput | null = null;
  /** Bumped by every new framing: a finished animation of an older one does nothing. */
  #epoch = 0;

  /** A settle or a page-turn crossfade is under way: a tap on the stage skips it before it advances (never the slow reveal). */
  isSettling(): boolean {
    return this.#settling;
  }

  /** Jumps an in-flight settle or crossfade to its end. */
  skipAhead(): void {
    if (!this.#settling || !this.#framing) return;
    this.#cancelAnimations();
    this.#arrive(++this.#epoch);
  }

  /** Puts `input`'s beat in `stage`: a new beat starts its camera move, the same beat only lays out again. */
  show(stage: HTMLElement, input: ComicStageInput): void {
    this.#mount(stage);
    this.#input = input;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width <= 0 || height <= 0) return;
    const { step, picture } = input;
    this.#placeholder = !picture?.src && Boolean(step.page.note);
    if (this.#placeholder) return this.#showPlaceholder(step, width, height);
    if (!picture?.src) return this.#blank();
    const pageChanged = this.#file !== null && this.#file !== step.page.file;
    if (this.#file !== step.page.file || !this.#win)
      this.#newPage(step.page.file, picture, pageChanged && !input.reducedMotion);
    const img = this.#img!;
    if (img.getAttribute("src") !== picture.src) this.#setSource(img, picture);
    this.#win!.style.display = "block";
    if (!(img.complete && img.naturalWidth > 0)) return;
    const source = { width: img.naturalWidth, height: img.naturalHeight };
    const beat = beatKeyOf(step);
    const layout = `${beat}|${width}x${height}|${source.width}x${source.height}|${input.reducedMotion}`;
    if (layout !== this.#layout) {
      this.#layout = layout;
      this.#frame(step, { width, height }, source, beat, pageChanged, input.reducedMotion);
    }
    this.#paintContent();
  }

  destroy(): void {
    this.#cancelAnimations();
    this.#epoch++;
    this.#layer?.remove();
    this.#stage = this.#layer = this.#content = this.#win = this.#img = this.#leaving = null;
    this.#input = null;
  }

  #again(): void {
    if (this.#stage && this.#input) this.show(this.#stage, this.#input);
  }

  #mount(stage: HTMLElement): void {
    if (this.#layer?.isConnected && this.#layer.parentElement === stage) return;
    this.#cancelAnimations();
    this.#layer?.remove();
    const layer = document.createElement("div");
    Object.assign(layer.style, {
      position: "absolute",
      inset: "0",
      overflow: "hidden",
      background: INK,
      pointerEvents: "none",
    });
    layer.dataset.comicLayer = "";
    const content = document.createElement("div");
    Object.assign(content.style, { position: "absolute", inset: "0", overflow: "hidden", zIndex: "1" });
    layer.append(content);
    stage.prepend(layer);
    this.#stage = stage;
    this.#layer = layer;
    this.#content = content;
    this.#win = this.#img = this.#leaving = null;
    this.#file = this.#beat = null;
    this.#layout = "";
    this.#framing = this.#at = this.#motion = null;
    this.#settling = false;
  }

  /** Drops the page a crossfade was fading out, so a cut-short or failed turn never leaves it up behind the new beat. */
  #dropLeaving(): void {
    this.#leaving?.remove();
    this.#leaving = null;
  }

  #blank(): void {
    this.#cancelAnimations();
    this.#settling = false;
    this.#dropLeaving();
    if (this.#win) this.#win.style.display = "none";
    this.#content?.replaceChildren();
  }

  #setSource(img: HTMLImageElement, picture: NonNullable<ComicStageInput["picture"]>): void {
    img.onload = () => this.#again();
    // A pack picture whose blob went stale: the screen's leases read it again (`mc-image-error`, `PictureLeases.watch`).
    img.onerror = () => {
      if (!picture.retry) {
        // No way to read it again: the previous page must not stay up under the new beat.
        if (img === this.#img) this.#dropLeaving();
      } else {
        img.dispatchEvent(
          new CustomEvent("mc-image-error", {
            bubbles: true,
            composed: true,
            detail: { key: picture.retry, src: picture.src },
          }),
        );
      }
    };
    img.src = picture.src ?? "";
  }

  #newPage(file: string, picture: NonNullable<ComicStageInput["picture"]>, crossfade: boolean): void {
    // The outgoing picture fades from where it is now (mid-settle or mid-reveal), not from the animation's end.
    const at = crossfade && this.#img ? this.#currentTransform() : null;
    if (at && this.#img) this.#img.style.transform = cssTransformOf(at);
    this.#cancelAnimations();
    this.#leaving?.remove();
    this.#leaving = crossfade ? this.#win : null;
    if (!crossfade) this.#win?.remove();
    const win = document.createElement("div");
    Object.assign(win.style, { position: "absolute", overflow: "hidden" });
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    Object.assign(img.style, {
      position: "absolute",
      left: "0",
      top: "0",
      maxWidth: "none",
      transformOrigin: "0 0",
      userSelect: "none",
      willChange: "transform",
    });
    win.append(img);
    this.#layer?.insertBefore(win, this.#content);
    this.#win = win;
    this.#img = img;
    this.#file = file;
    this.#beat = null;
    this.#layout = "";
    this.#framing = this.#at = this.#motion = null;
    this.#setSource(img, picture);
    if (crossfade) win.dataset.crossfade = "";
  }

  #frame(
    step: ComicReaderStepView,
    size: { width: number; height: number },
    source: { width: number; height: number },
    beat: string,
    pageChanged: boolean,
    reducedMotion: boolean,
  ): void {
    const win = this.#win!;
    const img = this.#img!;
    const framing = stageFramingOf(step, size, source, reducedMotion);
    const beatChanged = beat !== this.#beat;
    const crossfade = this.#leaving !== null && win.dataset.crossfade !== undefined && beatChanged;
    // Where the picture is right now, read before the old animations are dropped: a settle starts from there.
    const settleFrom =
      beatChanged && !crossfade && this.#framing?.mode === "camera" && framing.mode === "camera"
        ? this.#currentTransform()
        : null;
    this.#cancelAnimations();
    const epoch = ++this.#epoch;
    this.#framing = framing;
    this.#beat = beat;
    const { window } = framing;
    Object.assign(win.style, {
      left: `${window.x}px`,
      top: `${window.y}px`,
      width: `${window.width}px`,
      height: `${window.height}px`,
    });
    Object.assign(img.style, { width: `${source.width}px`, height: `${source.height}px` });
    img.style.transform = cssTransformOf(framing.start);
    this.#at = framing.start;
    if (crossfade && typeof win.animate === "function") {
      this.#settling = true;
      delete win.dataset.crossfade;
      const incoming = win.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CROSSFADE_MS, easing: EASING });
      const outgoing = this.#leaving!.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: CROSSFADE_MS,
        easing: EASING,
      });
      this.#fades = [incoming, outgoing];
      incoming.onfinish = () => this.#arrive(epoch);
      return;
    }
    delete win.dataset.crossfade;
    this.#leaving?.remove();
    this.#leaving = null;
    if (settleFrom && typeof img.animate === "function" && !sameTransform(settleFrom, framing.start)) {
      this.#settling = true;
      const animation = img.animate(
        [{ transform: cssTransformOf(settleFrom) }, { transform: cssTransformOf(framing.start) }],
        { duration: SETTLE_MS, easing: EASING },
      );
      this.#motion = { animation, from: settleFrom, to: framing.start };
      animation.onfinish = () => this.#arrive(epoch);
      return;
    }
    this.#settling = false;
    this.#startReveal(epoch);
  }

  /** The camera has arrived: the lettering goes up and a panel with more to show starts its slow pan. */
  #arrive(epoch: number): void {
    if (epoch !== this.#epoch || !this.#framing || !this.#img) return;
    this.#settling = false;
    this.#motion = null;
    this.#fades = [];
    this.#leaving?.remove();
    this.#leaving = null;
    this.#at = this.#framing.start;
    this.#img.style.transform = cssTransformOf(this.#framing.start);
    this.#startReveal(epoch);
    this.#paintContent();
  }

  #startReveal(epoch: number): void {
    const framing = this.#framing;
    const img = this.#img;
    if (!framing || !img || !framing.moves || typeof img.animate !== "function") return;
    img.style.transform = cssTransformOf(framing.end);
    const animation = img.animate(
      [{ transform: cssTransformOf(framing.start) }, { transform: cssTransformOf(framing.end) }],
      { duration: REVEAL_MS, easing: EASING },
    );
    this.#motion = { animation, from: framing.start, to: framing.end };
    animation.onfinish = () => {
      if (epoch !== this.#epoch) return;
      this.#motion = null;
      this.#at = framing.end;
    };
  }

  #currentTransform(): ImageTransform | null {
    const motion = this.#motion;
    if (!motion) return this.#at;
    const progress = motion.animation?.effect?.getComputedTiming().progress ?? 1;
    return lerpTransform(motion.from, motion.to, progress ?? 1);
  }

  #cancelAnimations(): void {
    this.#motion?.animation?.cancel();
    this.#motion = null;
    for (const fade of this.#fades) fade.cancel();
    this.#fades = [];
  }

  #showPlaceholder(step: ComicReaderStepView, width: number, height: number): void {
    this.#cancelAnimations();
    this.#settling = false;
    this.#dropLeaving();
    this.#framing = null;
    this.#file = step.page.file;
    this.#beat = beatKeyOf(step);
    this.#layout = "";
    if (this.#win) this.#win.style.display = "none";
    this.#paintContent(width, height);
  }

  /** The lettering of the beat over the picture; nothing while the camera is still arriving. */
  #paintContent(width = this.#stage?.clientWidth ?? 0, height = this.#stage?.clientHeight ?? 0): void {
    const content = this.#content;
    const step = this.#input?.step;
    if (!content || !step) return;
    content.replaceChildren();
    if (this.#settling || width <= 0 || height <= 0) return;
    const area: Rect = { x: 0, y: 0, width, height };
    if (this.#placeholder) {
      // An artboard whose picture is not on disk yet: the design's note in a dashed frame, lettered inside it.
      const inset = 14;
      const lit: Rect = {
        x: inset,
        y: inset,
        width: Math.max(0, width - inset * 2),
        height: Math.max(0, height - inset * 2),
      };
      const frame = document.createElement("div");
      Object.assign(frame.style, {
        position: "absolute",
        left: `${lit.x}px`,
        top: `${lit.y}px`,
        width: `${lit.width}px`,
        height: `${lit.height}px`,
        boxSizing: "border-box",
        border: `2px dashed ${PAPER}`,
        color: PAPER,
        opacity: "0.55",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "12px",
        font: "13px var(--mc-font-body, sans-serif)",
      });
      frame.textContent = step.page.note ?? "";
      content.append(frame);
      renderLettering(content, area, lit, step);
      return;
    }
    const framing = this.#framing;
    if (!framing) return;
    // A lettered page's printed balloons are the whole of a camera beat; a contained panel is always lettered.
    if (framing.mode === "camera" && step.page.lettered) return;
    renderLettering(content, area, framing.window, step);
  }
}

const sameTransform = (a: ImageTransform, b: ImageTransform): boolean =>
  Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.scale - b.scale) < 0.001;
