import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountDataModel } from "../shared/account-models.types.js";
import { McAccountDataStyles } from "./mc-account-data.styles.js";

/**
 * # Account: your data
 * "Export my data" and "Import a save file" on the signed-in Account page, with a line saying what happened.
 * Presentational: disabled and silent while `model.busy`. Stops: `data-export`, `data-import`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-data
 * @prop model - `AccountDataModel`.
 * @fires mc-account - `data-export` and `data-import`.
 */
export class McAccountData extends LitElement {
  static override styles = [ThemeStyles, McAccountDataStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountDataModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #button(stop: string, label: string, detail: AccountEventDetail) {
    return html`<mc-button
      data-stop=${stop}
      kind="secondary"
      wrap
      .label=${label}
      ?disabled=${this.model?.busy ?? false}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (!this.model?.busy) this.dispatchEvent(accountEvent(detail));
      }}
    ></mc-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="buttons">
        ${this.#button("data-export", m.exportLabel, { type: "data-export" })}
        ${this.#button("data-import", m.importLabel, { type: "data-import" })}
      </div>
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>`;
  }
}
