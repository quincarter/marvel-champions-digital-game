import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { tableTemplate } from "../../components/table-template.js";
import type { OverviewView } from "../../protocol/admin-protocol.js";
import { PATHS } from "../../shared/route.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { text } from "../../store/admin.store.js";
import { McAdminOverviewViewStyles } from "./mc-admin-overview-view.styles.js";

/**
 * # Overview
 * The server at a glance: a newer version when there is one, counts, the open rooms and, for an owner, what admins did last.
 *
 * @element mc-admin-overview-view
 */
export class McAdminOverviewView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, PageLinkStyles, McAdminOverviewViewStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false } };
  declare view: OverviewView;

  override render() {
    const { title, subtitle, update, tiles, rooms, activity } = this.view;
    const t = text.overview;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      ${update ? html`<mc-admin-update .view=${update}></mc-admin-update>` : nothing}
      <div class="tiles">
        ${tiles.map(
          ({ id, label, value, detail }) =>
            html`<mc-stat-tile
              variant="small"
              data-key=${id}
              .label=${label}
              .value=${value}
              .detail=${detail}
            ></mc-stat-tile>`,
        )}
      </div>
      <mc-admin-panel .heading=${t.rooms}>
        <a slot="end" href=${PATHS.rooms}>${t.allRooms}</a>
        ${tableTemplate(rooms)}
      </mc-admin-panel>
      ${activity ? html`<mc-admin-panel .heading=${t.activity}>${tableTemplate(activity)}</mc-admin-panel>` : nothing}
    </mc-admin-page>`;
  }
}
