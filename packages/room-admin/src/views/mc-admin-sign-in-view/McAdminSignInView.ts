import { BaseStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { AdminFormField, AdminSubmitDetail } from "../../components/mc-admin-form/mc-admin-form.types.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminSignInViewStyles } from "./mc-admin-sign-in-view.styles.js";

const t = text.signIn;
const FIELDS: readonly AdminFormField[] = [
  { key: "name", label: t.name, type: "text", autocomplete: "username", help: t.nameHelp },
  { key: "password", label: t.password, type: "password", autocomplete: "current-password", help: t.help },
];
const RESET = "node room-server.mjs reset-admin";
const RESETS = [
  { where: t.inDocker, help: "", command: `docker compose exec room-server ${RESET}` },
  { where: t.inNode, help: t.nodeHelp, command: RESET },
];

/**
 * # Sign in
 *
 * @element mc-admin-sign-in-view
 */
export class McAdminSignInView extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, McAdminSignInViewStyles];

  static override properties: PropertyDeclarations = {
    state: { attribute: false },
    serverName: { type: String, attribute: "server-name" },
  };

  declare state: FormState;
  declare serverName: string;

  constructor() {
    super();
    this.state = NO_FORM;
    this.serverName = "";
  }

  #submit = ({ detail: { values } }: CustomEvent<AdminSubmitDetail>): void =>
    send({ type: "sign-in", name: values.name ?? "", password: values.password ?? "" });

  override render() {
    return html`<mc-admin-gate .address=${location.host} .heading=${this.serverName || t.title} .intro=${t.intro}>
      <div>
        <mc-admin-form
          caret
          .fields=${FIELDS}
          .label=${t.button}
          .button=${t.button}
          .state=${this.state}
          @mc-admin-submit=${this.#submit}
        ></mc-admin-form>
        <section class="lost">
          <h2>${t.lost}</h2>
          <p>${t.lostHelp}</p>
          ${RESETS.map(
            ({ where, help, command }) =>
              html`<h3>${where}</h3>
                ${help ? html`<p>${help}</p>` : nothing}
                <code>${command}</code>`,
          )}
        </section>
      </div>
    </mc-admin-gate>`;
  }
}
