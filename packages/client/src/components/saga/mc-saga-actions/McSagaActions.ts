import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { SAGA_FEATURE } from "../saga.feature.js";
import type { SagaButtonModel, SagaEvent } from "../saga.types.js";
import { McSagaActionsStyles } from "./mc-saga-actions.styles.js";

/**
 * # Saga actions
 * The volume's two smaller buttons side by side. Each is a focus stop (`alt-0`, `alt-1`) while it can be pressed; one that
 * cannot stays in place, dimmed, and presses nothing.
 *
 * @element mc-saga-actions
 * @prop alts - `SagaButtonModel[]`.
 * @attr compact - Smaller buttons.
 * @fires mc-saga - `{ type: "alt", index }`.
 */
export class McSagaActions extends LitElement {
  static override styles = [ThemeStyles, McSagaActionsStyles];

  static override properties: PropertyDeclarations = {
    alts: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare alts: readonly SagaButtonModel[];
  declare compact: boolean;
  readonly #relay = new FeatureRelay<SagaEvent>(this, SAGA_FEATURE);

  constructor() {
    super();
    this.alts = [];
    this.compact = false;
  }

  override render() {
    if (this.alts.length === 0) return nothing;
    return html`${repeat(
      this.alts.map((alt, index) => ({ alt, index })),
      ({ index }) => index,
      ({ alt, index }) =>
        html`<mc-button
          kind="onInk"
          display
          data-stop=${alt.enabled ? `alt-${index}` : nothing}
          .label=${alt.label.toLocaleUpperCase()}
          ?disabled=${!alt.enabled}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            if (alt.enabled) this.#relay.say({ type: "alt", index });
          }}
        ></mc-button>`,
    )}`;
  }
}
