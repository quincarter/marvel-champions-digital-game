import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { SAGA_FEATURE } from "../saga.feature.js";
import type { SagaCopyModel, SagaEvent } from "../saga.types.js";
import { McSagaCopyRowStyles } from "./mc-saga-copy-row.styles.js";

/**
 * # Saga copy row
 * A stored online copy of a campaign (docs/online-campaigns.md 6.4): its name, the "Online copy" chip (a word, not only
 * a
 * colour), the box and where the run stands, whose table it came from and the seat this device held, then two buttons
 * that
 * sit beside the text, never over it: Open (the read-only Dossier) and Delete. Delete asks twice: the scene keeps the
 * first
 * tap and the model's `confirming` changes its words. Both are `mc-button`s, so a swipe that lifts over one presses
 * nothing.
 *
 * @element mc-saga-copy-row
 * @prop model - `SagaCopyModel`.
 * @fires mc-saga - `{ type: "copy", runId }` (Open) or `{ type: "delete-copy", runId }` (Delete).
 */
export class McSagaCopyRow extends LitElement {
  static override styles = [ThemeStyles, McSagaCopyRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: SagaCopyModel | null;
  readonly #relay = new FeatureRelay<SagaEvent>(this, SAGA_FEATURE);

  constructor() {
    super();
    this.model = null;
  }

  #press(event: Event, say: SagaEvent): void {
    event.stopPropagation();
    this.#relay.say(say);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="text" role="group" aria-label=${m.label}>
        <span class="name">${m.name.toLocaleUpperCase()}</span>
        <span class="chips"><mc-stamp tone="ink" label=${m.chip}></mc-stamp></span>
        <span class="detail">${m.detail}</span>
        ${m.who ? html`<span class="who">${m.who}</span>` : nothing}
      </div>
      <div class="buttons">
        <mc-button
          kind="primary"
          display
          data-stop=${m.stop}
          .label=${m.openLabel.toLocaleUpperCase()}
          @mc-press=${(event: Event) => this.#press(event, { type: "copy", runId: m.runId })}
        ></mc-button>
        <mc-button
          kind=${m.confirming ? "primary" : "secondary"}
          display
          data-stop=${m.deleteStop}
          accessible-label=${m.deleteName}
          .label=${m.deleteLabel.toLocaleUpperCase()}
          @mc-press=${(event: Event) => this.#press(event, { type: "delete-copy", runId: m.runId })}
        ></mc-button>
      </div>`;
  }
}
