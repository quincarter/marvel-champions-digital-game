import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type {
  AdminModChooseDetail,
  AdminModFindDetail,
  AdminModRuleDetail,
} from "../../components/mc-admin-room-mods/mc-admin-room-mods.types.js";
import type { AdminWelcomeSaveDetail } from "../../components/mc-admin-welcome/mc-admin-welcome.types.js";
import { type ContentPlayersView, type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminContentPlayersStyles } from "./mc-admin-content-players.styles.js";

/**
 * # Content for players
 * The Content page's column about the players' side of a room: the welcome message, and which mods hosts may allow.
 *
 * @element mc-admin-content-players
 */
export class McAdminContentPlayers extends LitElement {
  static override styles = [BaseStyles, BlockStyles, McAdminContentPlayersStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, state: { attribute: false } };

  declare view: ContentPlayersView;
  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  #save = ({ detail }: CustomEvent<AdminWelcomeSaveDetail>): void => send({ type: "save-welcome", text: detail.text });
  #rule = ({ detail }: CustomEvent<AdminModRuleDetail>): void =>
    send({ type: "save-settings", change: { modRule: detail.rule } });
  #choose = ({ detail }: CustomEvent<AdminModChooseDetail>): void =>
    send({ type: "choose-mod", id: detail.id, on: detail.on });
  #find = ({ detail }: CustomEvent<AdminModFindDetail>): void => send({ type: "find-mods", query: detail.query });

  override render() {
    const t = text.content;
    return html`<mc-admin-panel .heading=${t.welcome.heading}>
        <mc-admin-welcome
          .value=${this.view.welcome}
          .state=${this.state}
          @mc-admin-welcome-save=${this.#save}
        ></mc-admin-welcome>
      </mc-admin-panel>
      <mc-admin-panel .heading=${t.mods.heading}>
        <mc-admin-room-mods
          .view=${this.view}
          .state=${this.state}
          @mc-admin-mod-rule=${this.#rule}
          @mc-admin-mod-choose=${this.#choose}
          @mc-admin-mod-find=${this.#find}
        ></mc-admin-room-mods>
      </mc-admin-panel>`;
  }
}
