import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import {
  type ContentView,
  type FormState,
  NO_FORM,
  type StorageResult,
  type StorageWork,
} from "../../protocol/admin-protocol.js";
import { ColumnsStyles } from "../../shared/columns.styles.js";

/**
 * # Content
 * What the server stores, and what players see when they join. An owner's page. Each column is an element of its own.
 *
 * @element mc-admin-content-view
 */
export class McAdminContentView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, ColumnsStyles];
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    storing: { attribute: false },
    stored: { attribute: false },
  };

  declare view: ContentView;
  declare state: FormState;
  declare storing: StorageWork | null;
  declare stored: StorageResult | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.storing = null;
    this.stored = null;
  }

  override render() {
    const { title, subtitle, players, storage } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <div class="columns">
        <mc-admin-storage
          .view=${storage}
          .state=${this.state}
          .storing=${this.storing}
          .stored=${this.stored}
        ></mc-admin-storage>
        <mc-admin-content-players .view=${players} .state=${this.state}></mc-admin-content-players>
      </div>
    </mc-admin-page>`;
  }
}
