import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type { AdminSaveDetail } from "../../components/mc-admin-settings-form/mc-admin-settings-form.types.js";
import type { AdminToggleDetail } from "../../components/mc-admin-switch/mc-admin-switch.types.js";
import { type FormState, NO_FORM, type NetworkView } from "../../protocol/admin-protocol.js";
import { ColumnsStyles } from "../../shared/columns.styles.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminNetworkViewStyles } from "./mc-admin-network-view.styles.js";

/**
 * # Network
 * How players reach this server: its public address, with a test; the ways to open it to the outside; who can find it;
 * and the connections it accepts. An owner's page.
 *
 * @element mc-admin-network-view
 */
export class McAdminNetworkView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, ColumnsStyles, McAdminNetworkViewStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, state: { attribute: false } };

  declare view: NetworkView;
  declare state: FormState;

  constructor() {
    super();
    this.state = NO_FORM;
  }

  #save = ({ detail }: CustomEvent<AdminSaveDetail>): void => send({ type: "save-settings", change: detail });
  #test = (): void => send({ type: "test-address" });
  #toggle = ({ detail }: CustomEvent<AdminToggleDetail>): void =>
    send({ type: "save-settings", change: { [detail.key]: detail.value } });

  override render() {
    const { title, subtitle, settings, test, firstWay, ways, liveList, findable, proxy, facts } = this.view;
    const t = text.network;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <div class="columns">
        <div class="stack">
          <mc-admin-panel .heading=${t.address}>
            <mc-admin-settings-form
              .settings=${settings}
              .parts=${["network"]}
              .label=${t.address}
              .button=${text.settings.save}
              .state=${this.state}
              @mc-admin-save=${this.#save}
            ></mc-admin-settings-form>
            <mc-admin-address-test class="rule" .test=${test} @mc-admin-test=${this.#test}></mc-admin-address-test>
          </mc-admin-panel>
          <mc-admin-panel .heading=${t.access.heading}>
            <mc-admin-outside-access .ways=${ways} .first=${firstWay}></mc-admin-outside-access>
          </mc-admin-panel>
        </div>
        <div class="stack">
          <mc-admin-panel .heading=${t.find.heading}>
            <mc-admin-switch .view=${liveList} .state=${this.state} @mc-admin-toggle=${this.#toggle}></mc-admin-switch>
            <mc-admin-switch
              class="rule"
              .view=${findable}
              .state=${this.state}
              @mc-admin-toggle=${this.#toggle}
            ></mc-admin-switch>
          </mc-admin-panel>
          <mc-admin-panel .heading=${t.connections.heading}>
            <mc-admin-switch .view=${proxy} .state=${this.state} @mc-admin-toggle=${this.#toggle}></mc-admin-switch>
            <dl class="rule">
              ${facts.map(
                ({ label, value }) =>
                  html`<dt>${label}</dt>
                    <dd>${value}</dd>`,
              )}
            </dl>
          </mc-admin-panel>
        </div>
      </div>
    </mc-admin-page>`;
  }
}
