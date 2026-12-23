import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountReplaceModel } from "../shared/account-models.types.js";
import { McAccountReplaceStyles } from "./mc-account-replace.styles.js";

/**
 * # Account: replace the account's data
 * The question before a save file takes the place of the account's saves: what goes and what comes, then "Export a
 * backup first", the destructive "Replace everything" and Cancel. While `model.busy` the first two are off; Cancel only
 * while `model.replacing`. Stops: `replace-backup`, `replace-confirm`, `replace-cancel`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-replace
 * @prop model - `AccountReplaceModel`.
 * @fires mc-account - `replace-backup`, `replace-confirm` and `replace-cancel`.
 */
export class McAccountReplace extends LitElement {
  static override styles = [ThemeStyles, McAccountReplaceStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountReplaceModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #button(stop: string, label: string, detail: AccountEventDetail, off: boolean, tone: "danger" | "" = "") {
    return html`<mc-button
      data-stop=${stop}
      class=${tone}
      kind="secondary"
      wrap
      .label=${label}
      ?disabled=${off}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (!off) this.dispatchEvent(accountEvent(detail));
      }}
    ></mc-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="what">${m.lines.map((line) => html`<p>${line}</p>`)}</div>
      <div class="buttons">
        ${this.#button("replace-backup", m.backup, { type: "replace-backup" }, m.busy)}
        ${this.#button("replace-confirm", m.confirm, { type: "replace-confirm" }, m.busy, "danger")}
        ${this.#button("replace-cancel", m.cancel, { type: "replace-cancel" }, m.replacing)}
      </div>
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>`;
  }
}
