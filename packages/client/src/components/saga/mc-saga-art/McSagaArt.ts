import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { SagaArtModel } from "../saga.types.js";
import { McSagaArtStyles } from "./mc-saga-art.styles.js";

/**
 * # Saga art
 * The featured volume's picture, cropped toward the top: the box art, or a big faint glyph on the ink for a box with none (a pack
 * campaign's first letter, `?` for a sealed box this build lacks, else the volume number). The yellow VOL. tab sits at its corner
 * and a finished volume wears the tilted COMPLETE stamp, with the amber ADJUSTED one under it for a volume won only by adjusted
 * runs. The words say the state; the colours only agree.
 *
 * @element mc-saga-art
 * @prop model - `SagaArtModel`.
 * @attr compact - Smaller stamps (the stacked layout).
 */
export class McSagaArt extends LitElement {
  static override styles = [ThemeStyles, McSagaArtStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare model: SagaArtModel | null;
  declare compact: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
        m.picture
          ? html`<mc-picture-tile
              .picture=${{ ...m.picture, cover: { x: 0.5, y: 0.15 }, fill: "var(--mc-fill-ink)" }}
              .frame=${0}
            ></mc-picture-tile>`
          : html`<span class="glyph" aria-hidden="true">${m.glyph}</span>`
      }
      <span class="tag">${m.tag}</span>
      ${
        m.complete
          ? html`<span class="stamps"
              ><span class="stamp done">${m.complete}</span
              >${m.adjusted ? html`<span class="stamp adjusted">${m.adjusted}</span>` : nothing}</span
            >`
          : nothing
      }`;
  }
}
