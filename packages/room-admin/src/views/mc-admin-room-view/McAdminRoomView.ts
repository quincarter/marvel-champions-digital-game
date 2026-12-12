import { BlockStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { tableTemplate } from "../../components/table-template.js";
import type { RoomView } from "../../protocol/admin-protocol.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { PATHS } from "../../shared/route.js";
import { text } from "../../store/admin.store.js";
import { McAdminRoomViewStyles } from "./mc-admin-room-view.styles.js";

/**
 * # Room
 * One room: who is in it and how it is set up.
 *
 * @element mc-admin-room-view
 */
export class McAdminRoomView extends LitElement {
  static override styles = [BlockStyles, PageLinkStyles, McAdminRoomViewStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false } };
  declare view: RoomView;

  override render() {
    const { title, subtitle, people, peopleNote, facts } = this.view;
    const t = text.room;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <a slot="actions" href=${PATHS.rooms}>${t.back}</a>
      ${
        people
          ? html`<div class="columns">
              <mc-admin-panel .heading=${t.people} .note=${peopleNote}>${tableTemplate(people)}</mc-admin-panel>
              <mc-admin-panel .heading=${t.about}><mc-admin-facts .facts=${facts}></mc-admin-facts></mc-admin-panel>
            </div>`
          : nothing
      }
    </mc-admin-page>`;
  }
}
