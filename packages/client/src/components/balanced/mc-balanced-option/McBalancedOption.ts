import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { BALANCED_FEATURE } from "../balanced.feature.js";
import type { BalancedEvent, BalancedOptionModel } from "../balanced.types.js";
import { McBalancedOptionStyles } from "./mc-balanced-option.styles.js";

/**
 * # Balanced option
 * One whole-row choice on the Balanced prompt: a radio ring (a mode) or a checkbox (a toggle), its name and one wrapped line, and a badge
 * that says the state in words (SELECTED, ON, OFF), so the choice never rests on colour: the mark and the heavy red frame only echo it. The
 * row is one native button (`role` radio or switch, `aria-checked`), the focus stop `model.stop`, and a press raises the `event` it was
 * given.
 *
 * @element mc-balanced-option
 * @prop model - `BalancedOptionModel`.
 * @prop event - The `BalancedEvent` a press raises.
 * @fires mc-balanced - `BalancedEvent`.
 */
export class McBalancedOption extends LitElement {
  static override styles = [ThemeStyles, McBalancedOptionStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    event: { attribute: false },
  };

  declare model: BalancedOptionModel | null;
  declare event: BalancedEvent | null;
  readonly #relay = new FeatureRelay<BalancedEvent>(this, BALANCED_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.event = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<button
      type="button"
      data-stop=${m.stop}
      role=${m.kind === "radio" ? "radio" : "switch"}
      aria-checked=${m.chosen ? "true" : "false"}
      ?data-chosen=${m.chosen}
      @click=${(event: Event) => {
        event.stopPropagation();
        if (this.event) this.#relay.say(this.event);
      }}
    >
      <span class="mark ${m.kind}" aria-hidden="true"></span>
      <span class="text">
        <span class="title">${m.title.toLocaleUpperCase()}</span>
        <span class="detail">${m.detail}</span>
      </span>
      ${m.badge ? html`<span class="badge" ?data-chosen=${m.chosen}>${m.badge.toLocaleUpperCase()}</span>` : nothing}
    </button>`;
  }
}
