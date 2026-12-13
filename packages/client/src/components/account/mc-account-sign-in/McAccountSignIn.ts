import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountSignInModel } from "../shared/account-models.types.js";
import "../mc-account-provider-button/mc-account-provider-button.js";
import type { AccountProvider } from "../mc-account-provider-button/mc-account-provider-button.types.js";
import { McAccountSignInStyles } from "./mc-account-sign-in.styles.js";

/** The longest email address (RFC 5321) and the longest code the field takes (the code is six digits). */
const EMAIL_MAX = 254;
const CODE_MAX = 10;
/** The longest app code the field takes (ABCD-EFGH is nine characters). */
const APP_CODE_MAX = 12;

/**
 * # Account sign-in
 * The signed-out and signing-in sections of the Account page: the three ways in (Continue with Google, Continue with
 * Discord, Email me a code), the email address field, the code field, and the "under way" line with Cancel. Presentational:
 * it holds no text of its own (the page keeps what is typed and passes it back in `model`) and says what happened as
 * `mc-account` events. Stops: `google`, `discord`, `email`, `email-field`, `email-send`, `email-other`, `code-field`,
 * `code-verify`, `code-cancel`, `cancel`. Installed apps (issue #1482) draw their own steps: `app-browser` (one button),
 * `app-waiting` (the code from the website: `app-code-field`, `app-code-submit`, `app-again`, `cancel`) and, on the
 * website, `app-code` (`app-return`, then the code to read out). A page opened for an app (`forApp`) heads the `choose`
 * and email steps with who the sign-in is for.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-text-field`); defines `mc-account-provider-button`.
 *
 * @element mc-account-sign-in
 * @prop model - `AccountSignInModel`.
 * @fires mc-account - `AccountEventDetail`.
 */
export class McAccountSignIn extends LitElement {
  static override styles = [ThemeStyles, McAccountSignInStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountSignInModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #say(detail: AccountEventDetail): void {
    if (this.model?.busy) return;
    this.dispatchEvent(accountEvent(detail));
  }

  #button(stop: string, label: string, detail: AccountEventDetail, kind = "secondary"): TemplateResult {
    return html`<mc-button
      data-stop=${stop}
      kind=${kind}
      .label=${label}
      ?disabled=${this.model?.busy ?? false}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.#say(detail);
      }}
    ></mc-button>`;
  }

  #provider(provider: AccountProvider, label: string, detail: AccountEventDetail): TemplateResult {
    return html`<mc-account-provider-button
      data-stop=${provider}
      provider=${provider}
      .label=${label}
      ?disabled=${this.model?.busy ?? false}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.#say(detail);
      }}
    ></mc-account-provider-button>`;
  }

  #field(
    stop: string,
    label: string,
    hints: { readonly type: string; readonly autocomplete: string; readonly inputmode?: string; readonly max: number },
    value: string,
    placeholder: string,
    typed: (value: string) => AccountEventDetail,
    submit: AccountEventDetail,
  ): TemplateResult {
    return html`<mc-text-field
      data-stop=${stop}
      submits
      type=${hints.type}
      autocomplete=${hints.autocomplete}
      inputmode=${hints.inputmode ?? nothing}
      maxlength=${hints.max}
      ?disabled=${this.model?.busy ?? false}
      .value=${value}
      .label=${label}
      .placeholder=${placeholder}
      @mc-input=${(event: CustomEvent<McInputDetail>) => {
        event.stopPropagation();
        this.#say(typed(event.detail.value));
      }}
      @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
        event.stopPropagation();
        this.#say(submit);
      }}
    ></mc-text-field>`;
  }

  /** The section's heading; a sign-in opened for an installed app says so, and who it is for, once. */
  #head(m: AccountSignInModel): TemplateResult {
    return m.forApp ? html`<h2>${m.forApp.heading}</h2>` : html`<h2>${m.heading}</h2>`;
  }

  #forAppNote(m: AccountSignInModel): TemplateResult | typeof nothing {
    return m.forApp ? html`<p class="warn">${m.forApp.note}</p>` : nothing;
  }

  #appSteps(m: AccountSignInModel): TemplateResult {
    const app = m.app;
    switch (m.step) {
      case "app-browser":
        return html`<h2>${m.heading}</h2>
          <p>${app.intro}</p>
          ${this.#button("app-browser", app.signInBrowser, { type: "app-browser" }, "primary")}`;
      case "app-waiting":
        return html`<h2>${m.heading}</h2>
          <p role="status">${app.waiting}</p>
          <p class="label">${app.codeLabel}</p>
          ${this.#field(
            "app-code-field",
            app.codeLabel,
            { type: "text", autocomplete: "off", max: APP_CODE_MAX },
            app.codeValue,
            app.codePlaceholder,
            (value) => ({ type: "app-code-input", value }),
            { type: "app-code-submit" },
          )}
          ${this.#button("app-code-submit", app.submit, { type: "app-code-submit" }, "primary")}
          ${this.#button("app-again", app.again, { type: "app-browser" })}
          <!-- Cancel stays pressable while a code is being checked, like the other waiting step's. -->
          <mc-button
            data-stop="cancel"
            kind="secondary"
            .label=${m.cancel}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              this.dispatchEvent(accountEvent({ type: "cancel" }));
            }}
          ></mc-button>`;
      default:
        // The press hands straight to the flow, which opens the app link in the same task (a phone browser needs that).
        return html`<h2>${app.doneHeading}</h2>
          <mc-button
            data-stop="app-return"
            kind="primary"
            .label=${app.returnLabel}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              this.dispatchEvent(accountEvent({ type: "app-return" }));
            }}
          ></mc-button>
          <div role="status">
            <p>${app.typeHint}</p>
            <p class="app-code" part="app-code">${app.code}</p>
          </div>
          <p class="warn" role="note">${app.warning}</p>`;
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    switch (m.step) {
      case "app-browser":
      case "app-waiting":
      case "app-code":
        return this.#appSteps(m);
      case "choose":
        return html`${this.#head(m)}${this.#forAppNote(m)}
        ${this.#provider("google", m.google, { type: "sign-in", method: "google" })}
        ${this.#provider("discord", m.discord, { type: "sign-in", method: "discord" })}
        ${this.#provider("email", m.email, { type: "email-open" })}`;
      case "email-address":
        return html`${this.#head(m)}${this.#forAppNote(m)}
          <p class="label">${m.address.label}</p>
          ${this.#field(
            "email-field",
            m.address.label,
            { type: "email", autocomplete: "email", max: EMAIL_MAX },
            m.address.value,
            m.address.placeholder,
            (value) => ({ type: "email-input", value }),
            { type: "email-send" },
          )}
          ${this.#button("email-send", m.address.send, { type: "email-send" }, "primary")}
          ${this.#button("email-other", m.address.other, { type: "cancel" })}`;
      case "email-code":
        return html`${this.#head(m)}${this.#forAppNote(m)}
          <p>${m.code.sentTo}</p>
          <p class="label">${m.code.label}</p>
          ${this.#field(
            "code-field",
            m.code.label,
            { type: "text", autocomplete: "one-time-code", inputmode: "numeric", max: CODE_MAX },
            m.code.value,
            m.code.placeholder,
            (value) => ({ type: "code-input", value }),
            { type: "code-verify" },
          )}
          ${this.#button("code-verify", m.code.verify, { type: "code-verify" }, "primary")}
          ${this.#button("code-cancel", m.code.cancel, { type: "cancel" })}`;
      case "waiting":
        return html`${this.#head(m)}${this.#forAppNote(m)}
          <p>${m.waiting}</p>
          <!-- Cancel stays pressable while a request is out: it is how the player leaves a sign-in that hangs. -->
          <mc-button
            data-stop="cancel"
            kind="secondary"
            .label=${m.cancel}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              this.dispatchEvent(accountEvent({ type: "cancel" }));
            }}
          ></mc-button>`;
    }
  }
}
