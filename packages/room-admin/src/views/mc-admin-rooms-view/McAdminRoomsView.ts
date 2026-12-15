import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { tableTemplate } from "../../components/table-template.js";
import type { AdminRulesSaveDetail } from "../../components/mc-admin-room-rules/mc-admin-room-rules.types.js";
import { type FormState, NO_FORM, type RoomsView } from "../../protocol/admin-protocol.js";
import { send } from "../../store/admin.store.js";

/**
 * # Rooms
 * Every room on the server, and for an owner the rules new rooms start with.
 *
 * @element mc-admin-rooms-view
 */
export class McAdminRoomsView extends LitElement {
  static override styles = [BaseStyles, BlockStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, state: { attribute: false } };
  declare view: RoomsView;
  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  #save = ({ detail }: CustomEvent<AdminRulesSaveDetail>): void => send({ type: "save-room-rules", rules: detail });

  override render() {
    const { title, subtitle, rooms, rules } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <mc-admin-panel>${tableTemplate(rooms)}</mc-admin-panel>
      ${
        rules
          ? html`<mc-admin-panel .heading=${rules.heading} .note=${rules.note}>
              <mc-admin-room-rules
                .view=${rules}
                .state=${this.state}
                @mc-admin-rules-save=${this.#save}
              ></mc-admin-room-rules>
            </mc-admin-panel>`
          : nothing
      }
    </mc-admin-page>`;
  }
}
