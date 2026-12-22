import { css, html, LitElement, nothing, unsafeCSS, type PropertyDeclarations } from "lit";
import { decodedBakedPicture } from "../../../art/picture-bake-client.js";
import { FIT_SCALE_EVENT } from "../../../dom/fit-box.js";
import { layoutScale } from "../../../dom/scroll-geometry.js";
import { dotGrid, surface } from "../../../tokens.js";

const hex = (value: number): string => `#${value.toString(16).padStart(6, "0")}`;

/**
 * # Title art
 * What the Title draws under its page, in the DOM: the ink ground with its dot grid, this visit's picture covering the box, and
 * on a phone the scrim that keeps the paper text on top legible. It replaces the Phaser art layer (`scenes/title-art-layer.ts`):
 * the picture is decoded and downscaled to the box by the picture-bake worker (`art/picture-bake-client.ts`, the same decode the
 * rest of the app uses), then painted as one canvas with `object-fit: cover`, so the main thread's share is a single paint.
 *
 * It fills its container. Which picture to show is the caller's (`art/title-art.ts` picks one per visit).
 *
 * @element mc-title-art
 * @prop src - The picture's URL; none draws the ground alone.
 * @attr phone - Full-bleed with the legibility scrim.
 * @fires mc-title-art-ready - The picture has painted (or failed, or there is none): a screen can fade in on it.
 */
export class McTitleArt extends LitElement {
  static override styles = css`
    :host {
      position: absolute;
      inset: 0;
      display: block;
      overflow: hidden;
      background: var(--mc-fill-ink, ${unsafeCSS(hex(surface.ink.hex))});
      pointer-events: none;
    }
    .grid {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(
        circle at ${dotGrid.onInk.spacing / 2}px ${dotGrid.onInk.spacing / 2}px,
        rgba(244, 238, 226, ${dotGrid.onInk.alpha}) ${dotGrid.onInk.radius}px,
        transparent ${dotGrid.onInk.radius + 0.5}px
      );
      background-size: ${dotGrid.onInk.spacing}px ${dotGrid.onInk.spacing}px;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
    }
    .scrim {
      position: absolute;
      inset: 0;
      background: var(--mc-fill-ink, ${unsafeCSS(hex(surface.ink.hex))});
      opacity: 0.62;
    }
  `;

  static override properties: PropertyDeclarations = {
    src: { type: String },
    phone: { type: Boolean, reflect: true },
    canvas: { state: true },
  };

  declare src: string | null;
  declare phone: boolean;
  declare canvas: HTMLCanvasElement | null;
  /** Bumped by every decode, so a picture that finishes after the source changed is dropped. */
  #generation = 0;
  #resize: ResizeObserver | null = null;
  #decodedFor = "";

  constructor() {
    super();
    this.src = null;
    this.phone = false;
    this.canvas = null;
  }

  readonly #redecode = (): void => void this.#decode();

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(FIT_SCALE_EVENT, this.#redecode);
    // A resize to a very different size decodes again at that size, so a large window is not stretched from a thumbnail.
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(this.#redecode);
      this.#resize.observe(this);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener(FIT_SCALE_EVENT, this.#redecode);
    this.#resize?.disconnect();
    this.#resize = null;
    this.#generation++;
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("src")) void this.#decode();
  }

  async #decode(): Promise<void> {
    const src = this.src;
    // The size it is drawn at: couch mode and a fixed resolution scale the page up from a smaller layout.
    const scale = layoutScale(this);
    const box = {
      width: Math.max(1, Math.round(this.clientWidth * scale.x)),
      height: Math.max(1, Math.round(this.clientHeight * scale.y)),
    };
    const signature = `${src}@${box.width}x${box.height}`;
    if (signature === this.#decodedFor) return;
    this.#decodedFor = signature;
    const generation = ++this.#generation;
    if (!src) {
      this.canvas = null;
      this.#ready();
      return;
    }
    let canvas: HTMLCanvasElement | null = null;
    try {
      // On the page, so a plain 2D canvas (forPage): a bitmaprenderer one crashed the Android WebView.
      canvas = await decodedBakedPicture(src, box, false, undefined, true);
    } catch {
      canvas = null;
    }
    if (generation !== this.#generation) return;
    this.canvas = canvas;
    this.#ready();
  }

  #ready(): void {
    this.dispatchEvent(new CustomEvent("mc-title-art-ready", { bubbles: true, composed: true }));
  }

  override render() {
    return html`<div class="grid"></div>
      ${this.canvas ?? nothing} ${this.phone ? html`<div class="scrim"></div>` : nothing}`;
  }
}
