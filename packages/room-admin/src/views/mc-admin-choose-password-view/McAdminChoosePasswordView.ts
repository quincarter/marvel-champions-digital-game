import { html, LitElement, type PropertyDeclarations } from "lit";
import type { AdminFormField, AdminSubmitDetail } from "../../components/mc-admin-form/mc-admin-form.types.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { send, text } from "../../store/admin.store.js";

const t = text.choose;
const FIELDS: readonly AdminFormField[] = [
  { key: "password", label: t.next, type: "password", autocomplete: "new-password", help: t.help },
  { key: "again", label: t.again, type: "password", autocomplete: "new-password" },
];

/**
 * # Choose a password
 * In place of a one-time one, before anything else opens.
 *
 * @element mc-admin-choose-password-view
 */
export class McAdminChoosePasswordView extends LitElement {
  static override properties: PropertyDeclarations = { state: { attribute: false } };

  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  #submit = ({ detail: { values } }: CustomEvent<AdminSubmitDetail>): void =>
    send({ type: "choose-password", next: values.password ?? "", again: values.again ?? "" });

  override render() {
    return html`<mc-admin-gate .address=${location.host} .heading=${t.title} .intro=${t.intro}>
      <mc-admin-form
        .fields=${FIELDS}
        .label=${t.title}
        .button=${t.button}
        .state=${this.state}
        @mc-admin-submit=${this.#submit}
      ></mc-admin-form>
    </mc-admin-gate>`;
  }
}
