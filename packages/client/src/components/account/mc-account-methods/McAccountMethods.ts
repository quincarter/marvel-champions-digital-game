import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import type { McAccountAddMethod } from "../mc-account-add-method/McAccountAddMethod.js";
import "../mc-account-add-method/mc-account-add-method.js";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountMethodRowModel, AccountMethodsModel } from "../shared/account-methods.types.js";
import { McAccountMethodsStyles } from "./mc-account-methods.styles.js";

/**
 * # Account: ways to sign in
 * The account's sign-in methods (each with Remove, or why it can't be removed), then the buttons that add one, or the
 * add step under way (`mc-account-add-method`). Loading and a failed read with Try again take the list's place.
 * Presentational. Stops: `methods-retry`, `method:<id>:remove`, `method-add:<kind>` and the add step's own.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-text-field`).
 *
 * @element mc-account-methods
 * @prop model - `AccountMethodsModel`.
 * @fires mc-account - `methods-retry`, `method-remove`, `method-add` and the add step's events.
 */
export class McAccountMethods extends LitElement {
  static override styles = [ThemeStyles, McAccountMethodsStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountMethodsModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The add step's element, for scrolling it into view. */
  get step(): McAccountAddMethod | null {
    return this.renderRoot.querySelector<McAccountAddMethod>("mc-account-add-method");
  }

  #button(stop: string, label: string, detail: AccountEventDetail, off = false): TemplateResult {
    return html`<mc-button
      data-stop=${stop}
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

  #row(row: AccountMethodRowModel, inert: boolean): TemplateResult {
    return html`<li data-method=${row.id}>
      <div class="text">
        <div class="name">${row.name}</div>
        ${row.label ? html`<div class="meta">${row.label}</div>` : nothing}
        ${row.why ? html`<div class="meta why">${row.why}</div>` : nothing}
      </div>
      ${
        row.remove
          ? this.#button(`method:${row.id}:remove`, row.remove, { type: "method-remove", id: row.id }, inert)
          : nothing
      }
    </li>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      ${m.loading ? html`<p role="status">${m.loading}</p>` : nothing}
      ${
        m.failed
          ? html`<p class="error" role="alert">${m.failed.text}</p>
              ${this.#button("methods-retry", m.failed.retry, { type: "methods-retry" })}`
          : nothing
      }
      ${m.problem ? html`<p class="error" role="alert">${m.problem}</p>` : nothing}
      ${
        m.rows.length
          ? html`<ul>
              ${m.rows.map((row) => this.#row(row, m.inert))}
            </ul>`
          : nothing
      }
      ${m.add ? html`<mc-account-add-method .model=${m.add}></mc-account-add-method>` : nothing}
      ${
        m.adds.length
          ? html`<div class="adds">
              ${m.adds.map((add) =>
                this.#button(`method-add:${add.kind}`, add.label, { type: "method-add", kind: add.kind }),
              )}
            </div>`
          : nothing
      }`;
  }
}
