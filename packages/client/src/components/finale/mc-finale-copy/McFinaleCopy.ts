import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { FINALE_FEATURE } from "../finale.feature.js";
import type { FinaleCopyModel, FinaleEvent } from "../finale.types.js";
import { McFinaleCopyStyles } from "./mc-finale-copy.styles.js";

/**
 * # Finale copy
 * The words and buttons of the finale, bottom-aligned in their column: the caption in a paper box (the plain grid only), the headline in
 * Bangers one word to a line, the stat boxes (Issues first, then the box's own), the big button (Expert campaign, or Back to the saga) and
 * the outline button under it that reads the run again. Both buttons are focus stops (`primary`, `reread`).
 *
 * @element mc-finale-copy
 * @prop model - `FinaleCopyModel`.
 * @attr phone - Smaller headline.
 * @fires mc-finale - `FinaleEvent`.
 */
export class McFinaleCopy extends LitElement {
  static override styles = [ThemeStyles, McFinaleCopyStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: FinaleCopyModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<FinaleEvent>(this, FINALE_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  #say(type: FinaleEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${m.caption ? html`<p class="caption">${m.caption.toLocaleUpperCase()}</p>` : nothing}
      <h1>${m.headline.split(" ").join("\n")}</h1>
      <ul class="stats">
        ${repeat(
          m.stats,
          (stat) => stat.label,
          (stat) =>
            html`<li>
              <span class="label">${stat.label.toLocaleUpperCase()}</span>
              <span class="value">${stat.value}</span>
            </li>`,
        )}
      </ul>
      <mc-hint-button
        class="primary"
        kind="primary"
        display
        data-stop="primary"
        .label=${m.primary.label.toLocaleUpperCase()}
        .glyph=${m.primary.glyph}
        @mc-press=${this.#say("primary")}
      ></mc-hint-button>
      <button type="button" class="reread" data-stop="reread" @click=${this.#say("reread")}>
        ${m.reread.toLocaleUpperCase()}
      </button>`;
  }
}
