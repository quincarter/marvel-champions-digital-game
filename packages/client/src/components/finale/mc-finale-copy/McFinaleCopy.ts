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
 * Bangers one word to a line, the stat boxes (Issues first, then the box's own), the big button (Show what I unlocked, Expert campaign,
 * or Back to the saga) and the outline buttons under it: read the run again, Expert campaign when the big button plays the unlock
 * splash (#1524), and back to the Saga's campaign list when the big button goes elsewhere (#1521).
 * Every button is a focus stop (`primary`, `reread`, `expert`, `back`).
 *
 * @element mc-finale-copy
 * @prop model - `FinaleCopyModel`.
 * @attr phone - Smaller headline.
 * @attr compact - The headline on one line where it fits, and tighter boxes: something else shares the column.
 * @fires mc-finale - `FinaleEvent`.
 */
export class McFinaleCopy extends LitElement {
  static override styles = [ThemeStyles, McFinaleCopyStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    compact: { type: Boolean, reflect: true },
  };

  declare model: FinaleCopyModel | null;
  declare phone: boolean;
  declare compact: boolean;
  readonly #relay = new FeatureRelay<FinaleEvent>(this, FINALE_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.compact = false;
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
      <h1>${this.compact ? m.headline : m.headline.split(" ").join("\n")}</h1>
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
      <div class="more">
        <button type="button" class="outline" data-stop="reread" @click=${this.#say("reread")}>
          ${m.reread.toLocaleUpperCase()}
        </button>
        ${
          m.expert
            ? html`<button type="button" class="outline" data-stop="expert" @click=${this.#say("expert")}>
                ${m.expert.toLocaleUpperCase()}
              </button>`
            : nothing
        }
        ${
          m.back
            ? html`<button type="button" class="outline" data-stop="back" @click=${this.#say("back")}>
                ${m.back.toLocaleUpperCase()}
              </button>`
            : nothing
        }
      </div>`;
  }
}
