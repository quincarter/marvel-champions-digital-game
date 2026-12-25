import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import { ThemeStyles } from "@mc/ui";
import type { RewindPhotoModel } from "../rewind.types.js";
import { McRewindPhotoStyles } from "./mc-rewind-photo.styles.js";

const TEETH = 6;
const DEPTH = 14;

/** A polygon with a jagged (sawtooth) bottom edge, `DEPTH` px deep, across `TEETH` teeth. */
const TORN = (() => {
  const points = ["0 0", "100% 0", "100% 100%"];
  for (let i = TEETH; i >= 0; i--) {
    points.push(`${((i * 100) / TEETH).toFixed(3)}% ${i % 2 === 0 ? "100%" : `calc(100% - ${DEPTH}px)`}`);
  }
  return `polygon(${points.join(", ")})`;
})();

/**
 * # Rewind photo
 * The photo torn from the log: a paper frame tilted three degrees with a jagged bottom edge, the villain in grey inside it (cut with the same
 * tooth pattern), and the villain's taunt in a speech bubble that overlaps the torn edge. A page-based box with no villain picture shows its
 * last-read comic panel instead, cropped to that panel's own window (the crop is in the page picture's own pixels, measured once the picture
 * has loaded).
 *
 * @element mc-rewind-photo
 * @prop model - `RewindPhotoModel`.
 */
export class McRewindPhoto extends LitElement {
  static override styles = [ThemeStyles, McRewindPhotoStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    placed: { state: true },
  };

  declare model: RewindPhotoModel | null;
  /** The panel image's size and offset, once it has loaded. */
  declare placed: { readonly width: number; readonly left: number; readonly top: number } | null;

  constructor() {
    super();
    this.model = null;
    this.placed = null;
  }

  /** Fits the last panel into its window the way `coverFit` does: scale to cover, offset so the crop's own origin sits at the window's. */
  #place(image: HTMLImageElement): void {
    const panel = this.model?.panel;
    const window = this.renderRoot.querySelector<HTMLElement>(".window");
    if (!panel || !window || image.naturalWidth === 0) return;
    const scale = Math.max(window.clientWidth / panel.w, window.clientHeight / panel.h);
    const left = (window.clientWidth - panel.w * scale) / 2 - panel.x * scale;
    const top = (window.clientHeight - panel.h * scale) / 2 - panel.y * scale;
    this.placed = { width: image.naturalWidth * scale, left, top };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const panel = m.picture ? null : m.panel;
    const placed = this.placed;
    return html`<div class="frame" style=${`clip-path:${TORN}`}>
        <div class="window" role="img" aria-label=${m.name} style=${`clip-path:${TORN}`}>
          ${
            m.picture
              ? html`<mc-picture-tile
                  class=${m.inColour ? "fill colour" : "fill"}
                  .picture=${{ ...m.picture, cover: { x: 0.5, y: 0.2, centered: true } }}
                  .frame=${0}
                  ground="ink"
                ></mc-picture-tile>`
              : panel
                ? html`<img
                    class="panel"
                    alt=""
                    src=${panel.src}
                    style=${placed ? `width:${placed.width}px;left:${placed.left}px;top:${placed.top}px` : "visibility:hidden"}
                    @load=${(event: Event) => this.#place(event.target as HTMLImageElement)}
                  />`
                : nothing
          }
        </div>
      </div>
      ${
        m.taunt
          ? html`<mc-briefing-speech-bubble
              class="taunt"
              text=${m.taunt}
              speaker=${m.speaker}
            ></mc-briefing-speech-bubble>`
          : nothing
      }`;
  }
}
