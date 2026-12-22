import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent } from "../shared/account-events.types.js";
import type { AccountImportModel } from "../shared/account-models.types.js";
import { McAccountImportStyles } from "./mc-account-import.styles.js";

/**
 * # Account: a picked save file
 * What the file holds beside what is here, then one button and a line of detail for each of `model.choices`, in order.
 * Presentational: while `model.busy` every control is disabled and says nothing. Stops: `import-<key>`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-import
 * @prop model - `AccountImportModel`.
 * @fires mc-account - `import-choice` (`choice`).
 */
export class McAccountImport extends LitElement {
  static override styles = [ThemeStyles, McAccountImportStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountImportModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #side(side: AccountImportModel["file"]) {
    return html`<div class="side">
      <h3>${side.heading}</h3>
      ${side.lines.map((line) => html`<p>${line}</p>`)}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="sides">${this.#side(m.file)} ${this.#side(m.here)}</div>
      ${m.choices.map((choice) => {
        const disabled = m.busy || (choice.disabled ?? false);
        return html`<div class="choice">
          <mc-button
            data-stop=${`import-${choice.key}`}
            kind=${choice.primary ? "primary" : "secondary"}
            wrap
            .label=${choice.label}
            ?disabled=${disabled}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              if (!disabled) this.dispatchEvent(accountEvent({ type: "import-choice", choice: choice.key }));
            }}
          ></mc-button>
          <p>${choice.detail}</p>
        </div>`;
      })}
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>`;
  }
}
