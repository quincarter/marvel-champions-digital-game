import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { AdminFormField, AdminSubmitDetail } from "../../components/mc-admin-form/mc-admin-form.types.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { send, text } from "../../store/admin.store.js";
import { setupSteps } from "../setup-steps.js";

const t = text.choose;
const FIELDS: readonly AdminFormField[] = [
  { key: "password", label: t.next, type: "password", autocomplete: "new-password", help: t.help },
  { key: "again", label: t.again, type: "password", autocomplete: "new-password" },
];

/**
 * # Choose a password
 * In place of a one-time one, before anything else opens. On a new server it is the first step of the setup.
 *
 * @element mc-admin-choose-password-view
 * @attr setup - It is.
 */
export class McAdminChoosePasswordView extends LitElement {
  static override properties: PropertyDeclarations = {
    state: { attribute: false },
    setup: { type: Boolean },
  };

  declare state: FormState;
  declare setup: boolean;

  constructor() {
    super();
    this.state = NO_FORM;
    this.setup = false;
  }

  #submit = ({ detail: { values } }: CustomEvent<AdminSubmitDetail>): void =>
    send({ type: "choose-password", next: values.password ?? "", again: values.again ?? "" });

  override render() {
    return html`<mc-admin-gate .wide=${this.setup} .address=${location.host} .heading=${t.title} .intro=${t.intro}>
      ${this.setup ? setupSteps(null) : nothing}
      <mc-admin-form
        caret
        .fields=${FIELDS}
        .label=${t.title}
        .button=${t.button}
        .state=${this.state}
        @mc-admin-submit=${this.#submit}
      ></mc-admin-form>
    </mc-admin-gate>`;
  }
}
