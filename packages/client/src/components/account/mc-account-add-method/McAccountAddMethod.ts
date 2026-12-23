import { ThemeStyles, type McInputDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountAddMethodModel } from "../shared/account-methods.types.js";
import { McAccountAddMethodStyles } from "./mc-account-add-method.styles.js";

const EMAIL_MAX = 254;
const CODE_MAX = 12;

/**
 * # Account: add a way to sign in
 * One step of adding a Google, Discord or email sign-in: what to do or what happened, the buttons that confirm with a
 * way already used, or one field (an address or a code) with its send button, then Cancel or Close. Stops:
 * `method-confirm:<provider>`, `method-field`, `method-submit`, `method-resend`, `method-site`, `method-again`, `method-cancel`.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-text-field`).
 *
 * @element mc-account-add-method
 * @prop model - `AccountAddMethodModel`.
 * @fires mc-account - `method-confirm-with`, `method-input`, `method-submit`, `method-new-code`, `method-add`, `method-open-site` and
 * `method-cancel`.
 */
export class McAccountAddMethod extends LitElement {
  static override styles = [ThemeStyles, McAccountAddMethodStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountAddMethodModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #say(detail: AccountEventDetail): void {
    this.dispatchEvent(accountEvent(detail));
  }

  #button(stop: string, label: string, detail: AccountEventDetail, kind = "secondary"): TemplateResult {
    return html`<mc-button
      data-stop=${stop}
      kind=${kind}
      wrap
      .label=${label}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.#say(detail);
      }}
    ></mc-button>`;
  }

  #field(field: NonNullable<AccountAddMethodModel["field"]>): TemplateResult {
    const email = field.kind === "email";
    return html`<p class="label">${field.label}</p>
      <mc-text-field
        data-stop="method-field"
        submits
        type=${email ? "email" : "text"}
        autocomplete=${email ? "email" : "one-time-code"}
        inputmode=${email ? "email" : "numeric"}
        maxlength=${email ? EMAIL_MAX : CODE_MAX}
        .value=${field.value}
        .label=${field.label}
        .placeholder=${field.placeholder}
        @mc-input=${(event: CustomEvent<McInputDetail>) => {
          event.stopPropagation();
          this.#say({ type: "method-input", value: event.detail.value });
        }}
        @mc-submit=${(event: Event) => {
          event.stopPropagation();
          this.#say({ type: "method-submit" });
        }}
      ></mc-text-field>
      ${this.#button("method-submit", field.submit, { type: "method-submit" }, "primary")}`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h3>${m.heading}</h3>
      <div role="status">${m.lines.map((line) => html`<p>${line}</p>`)}</div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      ${m.providers.map((each) =>
        this.#button(`method-confirm:${each.provider}`, each.label, {
          type: "method-confirm-with",
          provider: each.provider,
        }),
      )}
      ${m.field ? this.#field(m.field) : nothing}
      ${m.resend ? this.#button("method-resend", m.resend, { type: "method-new-code" }, "primary") : nothing}
      ${m.site ? this.#button("method-site", m.site, { type: "method-open-site" }, "primary") : nothing}
      ${
        m.again
          ? this.#button("method-again", m.again.label, { type: "method-add", kind: m.again.kind }, "primary")
          : nothing
      }
      ${this.#button("method-cancel", m.leave, { type: "method-cancel" })}`;
  }
}
