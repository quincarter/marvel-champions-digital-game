import { BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { tableTemplate } from "../../components/table-template.js";
import type { RoomsView } from "../../protocol/admin-protocol.js";

/**
 * # Rooms
 * Every room on the server.
 *
 * @element mc-admin-rooms-view
 */
export class McAdminRoomsView extends LitElement {
  static override styles = [BlockStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false } };
  declare view: RoomsView;

  override render() {
    const { title, subtitle, rooms } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <mc-admin-panel>${tableTemplate(rooms)}</mc-admin-panel>
    </mc-admin-page>`;
  }
}
