import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { SAGA_FEATURE } from "../saga.feature.js";
import type { SagaEvent, SagaCtaModel } from "../saga.types.js";
import { McSagaCtaStyles } from "./mc-saga-cta.styles.js";

/**
 * # Saga call to action
 * The one big button of the featured volume (Continue, Start vol. 2, Reread the run, Unlock, Locked): a red row button in
 * Bangers. Unavailable, it stays in place and says why as its tooltip, and it is no focus stop (Start and A must not press a
 * disabled one). The `cta` stop.
 *
 * @element mc-saga-cta
 * @prop model - `SagaCtaModel`.
 * @attr size - The label size in px.
 * @fires mc-saga - `{ type: "cta" }`.
 */
export class McSagaCta extends LitElement {
  static override styles = [ThemeStyles, McSagaCtaStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    size: { type: Number },
  };

  declare model: SagaCtaModel | null;
  declare size: number;
  readonly #relay = new FeatureRelay<SagaEvent>(this, SAGA_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.size = 21;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    this.style.setProperty("--mc-button-size", `${this.size}px`);
    return html`<mc-hint-button
      kind="primary"
      display
      row
      data-stop=${m.enabled ? "cta" : nothing}
      .label=${m.label.toLocaleUpperCase()}
      ?disabled=${!m.enabled}
      .reason=${m.reason ?? ""}
      .glyph=${m.enabled ? m.glyph : null}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (m.enabled) this.#relay.say({ type: "cta" });
      }}
    ></mc-hint-button>`;
  }
}
