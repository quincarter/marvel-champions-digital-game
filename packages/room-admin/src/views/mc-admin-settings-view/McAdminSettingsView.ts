import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type {
  AdminSaveDetail,
  AdminSettingsPart,
} from "../../components/mc-admin-settings-form/mc-admin-settings-form.types.js";
import { type FormState, NO_FORM, type SettingsView } from "../../protocol/admin-protocol.js";
import { ColumnsStyles } from "../../shared/columns.styles.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { PATHS } from "../../shared/route.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminSettingsViewStyles } from "./mc-admin-settings-view.styles.js";

const PARTS: readonly AdminSettingsPart[] = ["name", "password", "join"];

/**
 * # Settings
 * Everything the setup asked, to change later, beside the invitation for players.
 *
 * @element mc-admin-settings-view
 */
export class McAdminSettingsView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, ColumnsStyles, PageLinkStyles, McAdminSettingsViewStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, state: { attribute: false } };

  declare view: SettingsView;
  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  #save = ({ detail }: CustomEvent<AdminSaveDetail>): void => send({ type: "save-settings", change: detail });

  override render() {
    const { title, subtitle, settings, invitation } = this.view;
    const t = text.settings;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <div class="columns">
        <mc-admin-panel .heading=${t.server}>
          <mc-admin-settings-form
            .settings=${settings}
            .parts=${PARTS}
            .label=${title}
            .button=${t.save}
            .state=${this.state}
            @mc-admin-save=${this.#save}
          ></mc-admin-settings-form>
          <p class="note">${t.networkNote} <a href=${PATHS.network}>${t.networkLink}</a></p>
        </mc-admin-panel>
        <mc-admin-panel .heading=${text.invite.title}>
          <mc-admin-invitation .invitation=${invitation}></mc-admin-invitation>
        </mc-admin-panel>
      </div>
    </mc-admin-page>`;
  }
}
