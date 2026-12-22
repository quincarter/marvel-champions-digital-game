import { BaseStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { type ContentView, type FormState, NO_FORM } from "../../protocol/admin-protocol.js";

/**
 * # Content
 * What the server stores, and what players see when they join. An owner's page. Each column is an element of its own.
 *
 * @element mc-admin-content-view
 */
export class McAdminContentView extends LitElement {
  static override styles = [BaseStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, state: { attribute: false } };

  declare view: ContentView;
  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  override render() {
    const { title, subtitle, players } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <mc-admin-content-players .view=${players} .state=${this.state}></mc-admin-content-players>
    </mc-admin-page>`;
  }
}
