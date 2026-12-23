import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountExistingChoiceModel, AccountExistingSavesModel } from "../shared/account-models.types.js";
import { McAccountExistingSavesStyles } from "./mc-account-existing-saves.styles.js";

/**
 * # Account: this device already has saves
 * Asked during a sign-in when this device and the account both hold saves (#1159): what each side has, then the three
 * answers with what each does (replace first), then "Save a backup file first" and its status line. Presentational:
 * while `model.busy` every control is disabled and says nothing. Stops: `existing-replace`, `existing-merge`,
 * `existing-cancel`, `existing-backup`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-existing-saves
 * @prop model - `AccountExistingSavesModel`.
 * @fires mc-account - `existing-saves` (`choice`) and `existing-backup`.
 */
export class McAccountExistingSaves extends LitElement {
  static override styles = [ThemeStyles, McAccountExistingSavesStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountExistingSavesModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #button(stop: string, label: string, kind: "primary" | "secondary", detail: AccountEventDetail) {
    return html`<mc-button
      data-stop=${stop}
      kind=${kind}
      wrap
      .label=${label}
      ?disabled=${this.model?.busy ?? false}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (!this.model?.busy) this.dispatchEvent(accountEvent(detail));
      }}
    ></mc-button>`;
  }

  #choice(choice: "replace" | "merge" | "cancel", words: AccountExistingChoiceModel) {
    return html`<div class="choice">
      ${this.#button(`existing-${choice}`, words.label, choice === "replace" ? "primary" : "secondary", {
        type: "existing-saves",
        choice,
      })}
      <p>${words.detail}</p>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="sides">
        <p class="device">${m.device}</p>
        <p class="account">${m.account}</p>
      </div>
      ${this.#choice("replace", m.replace)} ${m.merge ? this.#choice("merge", m.merge) : nothing}
      ${this.#choice("cancel", m.cancel)}
      <div class="backup">
        ${this.#button("existing-backup", m.backup, "secondary", { type: "existing-backup" })}
        <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>
      </div>`;
  }
}
