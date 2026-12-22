import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type {
  AdminSaveDetail,
  AdminSettingsPart,
} from "../../components/mc-admin-settings-form/mc-admin-settings-form.types.js";
import type { AdminToggleDetail } from "../../components/mc-admin-switch/mc-admin-switch.types.js";
import type { RoomBranding } from "@mc/sync-worker/room-branding";
import {
  type FormState,
  NO_FORM,
  type PictureResult,
  type PictureWork,
  type SettingsView,
} from "../../protocol/admin-protocol.js";
import { ColumnsStyles } from "../../shared/columns.styles.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { sendPick, sendRemove } from "../../shared/picture-events.js";
import { PATHS } from "../../shared/route.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminSettingsViewStyles } from "./mc-admin-settings-view.styles.js";

const PARTS: readonly AdminSettingsPart[] = ["name", "password", "join"];

/**
 * # Settings
 * Everything the setup asked, to change later, beside the invitation for players; and the version the server runs.
 *
 * @element mc-admin-settings-view
 */
export class McAdminSettingsView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, ColumnsStyles, PageLinkStyles, McAdminSettingsViewStyles];
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    branding: { attribute: false },
    work: { attribute: false },
    result: { attribute: false },
  };

  declare view: SettingsView;
  declare state: FormState;
  declare branding: RoomBranding;
  declare work: PictureWork | null;
  declare result: PictureResult | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.branding = {};
    this.work = null;
    this.result = null;
  }

  #save = ({ detail }: CustomEvent<AdminSaveDetail>): void => send({ type: "save-settings", change: detail });
  #toggle = ({ detail }: CustomEvent<AdminToggleDetail>): void =>
    send({ type: "save-settings", change: { [detail.key]: detail.value } });

  override render() {
    const { title, subtitle, settings, updates, invitation } = this.view;
    const t = text.settings;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <div class="columns">
        <div class="stack">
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
          <mc-admin-panel .heading=${text.branding.title}>
            <mc-admin-branding
              .branding=${this.branding}
              .name=${settings.name}
              .result=${this.result}
              .work=${this.work}
              @mc-admin-picture-pick=${sendPick}
              @mc-admin-picture-remove=${sendRemove}
            ></mc-admin-branding>
          </mc-admin-panel>
          <mc-admin-panel class="updates" .heading=${updates.heading}>
            <mc-admin-facts .facts=${updates.facts}></mc-admin-facts>
            ${
              updates.check
                ? html`<mc-admin-switch
                    .view=${updates.check}
                    .state=${this.state}
                    @mc-admin-toggle=${this.#toggle}
                  ></mc-admin-switch>`
                : nothing
            }
            ${updates.note ? html`<p class="note">${updates.note}</p>` : nothing}
          </mc-admin-panel>
        </div>
        <mc-admin-panel .heading=${text.invite.title}>
          <mc-admin-invitation .invitation=${invitation}></mc-admin-invitation>
        </mc-admin-panel>
      </div>
    </mc-admin-page>`;
  }
}
