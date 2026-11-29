import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { coverCropFavoringBeats } from "../../../view/comic-crop.js";
import type { RunPageCrop } from "../../../view/campaign-run-model.js";
import { McPageCropStyles } from "./mc-page-crop.styles.js";

/**
 * # Page crop
 * A window onto a comic page: the part of the page picture a crop names (an issue's own panels, or a whole page) cover-fitted into the
 * element's box and cut off at its edge, never stretched. The crop's page size is known, so the picture is placed without waiting for it to
 * load; the box is measured and measured again when it resizes. The crop window leans toward the crop's own panels
 * (`coverCropFavoringBeats`) so a blank gutter between two panels is not what shows. Decorative (`aria-hidden`): the part that holds it
 * names the page.
 *
 * @element mc-page-crop
 * @prop src - The page picture's URL.
 * @prop crop - `RunPageCrop`: the page's file, its size, the crop rect and the panels in it.
 * @attr grayscale - The picture in grey.
 */
export class McPageCrop extends LitElement {
  static override styles = [McPageCropStyles];

  static override properties: PropertyDeclarations = {
    src: { type: String },
    crop: { attribute: false },
    grayscale: { type: Boolean, reflect: true },
    box: { state: true },
  };

  declare src: string;
  declare crop: RunPageCrop | null;
  declare grayscale: boolean;
  declare box: { readonly width: number; readonly height: number } | null;
  #observer: ResizeObserver | null = null;

  constructor() {
    super();
    this.src = "";
    this.crop = null;
    this.grayscale = false;
    this.box = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === "undefined") return;
    this.#observer = new ResizeObserver(() => this.#measure());
    this.#observer.observe(this);
  }

  override disconnectedCallback(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    super.disconnectedCallback();
  }

  protected override firstUpdated(): void {
    this.#measure();
  }

  #measure(): void {
    const width = this.clientWidth;
    const height = this.clientHeight;
    if (width <= 0 || height <= 0) return;
    if (this.box?.width !== width || this.box?.height !== height) this.box = { width, height };
  }

  override render() {
    const { crop, box } = this;
    if (!crop || !box || !this.src) return nothing;
    const fit = coverCropFavoringBeats(crop, box);
    return html`<img
      alt=""
      aria-hidden="true"
      src=${this.src}
      style=${`width:${crop.width * fit.scale}px;left:${-fit.cropX * fit.scale}px;top:${-fit.cropY * fit.scale}px`}
    />`;
  }
}
