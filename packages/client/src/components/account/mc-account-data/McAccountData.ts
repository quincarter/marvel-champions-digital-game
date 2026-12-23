import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountDataModel } from "../shared/account-models.types.js";
import { McAccountDataStyles } from "./mc-account-data.styles.js";

/**
 * # Account: your data
 * "Export my data" and "Import a save file" on the signed-in Account page, with a line saying what happened and, after
 * an import, the mods it lists that are not here.
 * Presentational: disabled and silent while `model.busy`. Stops: `data-export`, `data-import`, `data-mods`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-data
 * @prop model - `AccountDataModel`.
 * @fires mc-account - `data-export`, `data-import` and `data-mods`.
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
      <div class="result">
        <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>
        ${
          m.mods
            ? html`<p class="mods">${m.mods.text}</p>
                ${this.#button("data-mods", m.mods.button, { type: "data-mods" })}`
            : nothing
        }
      </div>`;
  }

  /** Brings what an import said, and its button, into view (a phone's page is longer than its screen). */
  reveal(): void {
    this.renderRoot.querySelector(".result")?.scrollIntoView?.({ block: "nearest" });
  }
}
