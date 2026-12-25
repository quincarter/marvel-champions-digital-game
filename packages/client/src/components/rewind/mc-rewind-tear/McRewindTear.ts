import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { ThemeStyles } from "@mc/ui";
import type { RewindTearModel } from "../rewind.types.js";
import { McRewindTearStyles } from "./mc-rewind-tear.styles.js";

const TEETH = 13;
/** How far a tooth stands out from the line, and how much bare paper the torn edge shows, in percent of the width. */
const TOOTH = 2.2;
const EDGE = 1.4;

/** The tear from the top of the page to its foot, a little to the left as it falls, pushed `by` percent to the right. */
const line = (by: number): string[] =>
  Array.from({ length: TEETH + 1 }, (_, i) => {
    const x = 57 - (14 * i) / TEETH + (i % 2 === 0 ? TOOTH : -TOOTH) + by;
    return `${x.toFixed(2)}% ${((100 * i) / TEETH).toFixed(2)}%`;
  });
const left = (by: number): string => `polygon(0 0, ${line(by).join(", ")}, 0 100%)`;
const right = (by: number): string => `polygon(100% 0, ${line(by).join(", ")}, 100% 100%)`;

const LEFT = { paper: left(0), print: left(-EDGE) };
const RIGHT = { paper: right(0), print: right(EDGE) };

/**
 * # Rewind tear
 * A lost issue ends (#1680): the comic page, printed in black and white, splits down the middle and the villain comes through it
 * in full colour, then all of it clears to the Rewind page. Only drawn while the page's entrance plays; it says nothing the page
 * does not, so it is hidden from a reader. It covers the page's buttons, so it takes the press that ends it.
 *
 * @element mc-rewind-tear
 * @prop model - `RewindTearModel`.
 */
export class McRewindTear extends LitElement {
  static override styles = [ThemeStyles, McRewindTearStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: RewindTearModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("aria-hidden", "true");
  }

  #half(side: "left" | "right", cut: typeof LEFT) {
    const page = this.model?.page;
    return html`<div class="half ${side}" style=${styleMap({ clipPath: cut.paper })}>
      <div class="print" style=${styleMap({ clipPath: cut.print })}>
        ${
          page
            ? html`<mc-picture-tile
                .picture=${{ ...page, cover: { x: 0.5, y: 0.2 } }}
                .frame=${0}
                ground="ink"
              ></mc-picture-tile>`
            : nothing
        }
      </div>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="behind">
        <div class="rays"></div>
        <mc-picture-tile
          class="villain"
          .picture=${{ ...m.villain, cover: { x: 0.5, y: 0.2, centered: true } }}
          .frame=${0}
        ></mc-picture-tile>
      </div>
      ${this.#half("left", LEFT)}${this.#half("right", RIGHT)}`;
  }
}
