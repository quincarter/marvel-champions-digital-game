/**
 * The screen's wallpaper in the DOM, under the page: the ground, this visit's title picture covering the screen (cropped
 * around a point a little above its middle), and over the picture a wash of the ground from `WASH_TOP` at the top to
 * `WASH_FOOT` at the foot, as the scene drew them on the canvas (`scenes/player-stats-backdrop.ts`). The picture is picked
 * once per visit (`pickStatsArt`) and decoded off the main thread (`decoding="async"`); until it has loaded only the ground
 * shows, and `drawn` is null.
 */
import { html, nothing, type TemplateResult } from "lit";
import type { TitleArt } from "../../../art/title-art.js";
import { ART_FOCUS_Y, WASH_FOOT, WASH_TOP } from "../../../scenes/player-stats-art.js";
import { surface } from "../../../tokens.js";

const rgb = (hex: number): string => `${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}`;
const PAPER = rgb(surface.paper.hex);

const LAYER = "position:absolute;inset:0;pointer-events:none";

export class StatsBackdropDom {
  readonly #image: HTMLImageElement | null;
  #drawn: string | null = null;

  /**
   * `listen` ties the picture's load to the page's visit, so a load after the page left changes nothing; `loaded` asks
   * for a redraw.
   */
  constructor(
    art: TitleArt | null,
    listen: (target: EventTarget, type: string, fn: () => void) => void,
    loaded: () => void,
  ) {
    if (!art) {
      this.#image = null;
      return;
    }
    const image = document.createElement("img");
    image.alt = "";
    image.decoding = "async";
    image.setAttribute("aria-hidden", "true");
    image.style.cssText = `${LAYER};width:100%;height:100%;object-fit:cover;object-position:50% ${ART_FOCUS_Y * 100}%`;
    listen(image, "load", () => {
      this.#drawn = art.key;
      loaded();
    });
    image.src = art.url;
    this.#image = image;
  }

  /** The picture's key once it has loaded, null before (or with no picture): e2e reads it. */
  get drawn(): string | null {
    return this.#drawn;
  }

  render(): TemplateResult {
    const shown = this.#drawn !== null;
    return html`<div class="mc-stats-backdrop" style="${LAYER};background:rgb(${PAPER})">
      ${shown ? this.#image : nothing}
      ${
        shown
          ? html`<div
              style="${LAYER};background:linear-gradient(to bottom, rgba(${PAPER}, ${WASH_TOP}), rgba(${PAPER}, ${WASH_FOOT}))"
            ></div>`
          : nothing
      }
    </div>`;
  }
}
