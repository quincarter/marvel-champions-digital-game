import { BaseStyles, InkTextStyles } from "@mc/ui/panel";
import { roomPicturePath, type RoomBranding } from "@mc/sync-worker/room-branding";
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
  { where: t.inWindows, help: t.downloadHelp, command: 'cmd /c "Start room server.cmd" reset-admin' },
  { where: t.inMac, help: t.downloadHelp, command: '"./Start room server.command" reset-admin' },
  { where: t.inLinux, help: t.downloadHelp, command: "./start-room-server reset-admin" },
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
    branding: { attribute: false },
  };

  declare state: FormState;
  declare serverName: string;
  declare branding: RoomBranding;

  constructor() {
    super();
    this.state = NO_FORM;
    this.serverName = "";
    this.branding = {};
  }

  #submit = ({ detail: { values } }: CustomEvent<AdminSubmitDetail>): void =>
    send({ type: "sign-in", name: values.name ?? "", password: values.password ?? "" });

  override render() {
    const { logo, background } = this.branding;
    const own = (picture: "logo" | "background", id: string | undefined): string =>
      id ? `/api${roomPicturePath(picture, id)}` : "";
    return html`<mc-admin-gate
      .address=${location.host}
      .heading=${this.serverName || t.title}
      .intro=${t.intro}
      .logo=${own("logo", logo)}
      .background=${own("background", background)}
    >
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
