import { BaseStyles, BlockStyles, InkTextStyles, type PressDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { type FormState, NO_FORM, type RoomRulesView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminRulesSaveDetail } from "./mc-admin-room-rules.types.js";
import { McAdminRoomRulesStyles } from "./mc-admin-room-rules.styles.js";

/**
 * # Admin room rules
 * The rules every new room starts with (#1454): for now, whether a host must choose a password. The switch only
 * changes what is shown; "Save rules" sends it, so a rule is never changed by a stray press. Once the server has
 * answered, what it holds is what is shown.
 *
 * @element mc-admin-room-rules
 * @fires mc-admin-rules-save - `AdminRulesSaveDetail`.
 */
export class McAdminRoomRules extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminRoomRulesStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    draft: { state: true },
  };

  declare view: RoomRulesView;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** What the switch shows while it differs from what the server holds; null: the same. */
  declare draft: boolean | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.draft = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("view") as RoomRulesView | undefined;
    // The server's answer came in: what it holds is what is shown.
    if (before && before.on !== this.view.on) this.draft = null;
    const state = changed.get("state") as FormState | undefined;
    if (state && state.attempt !== this.state.attempt && this.state.field === "roomRules") this.draft = null;
  }

  #press = (event: CustomEvent<PressDetail>): void => {
    event.stopPropagation();
    if (this.state.busy) return;
    const on = !(this.draft ?? this.view.on);
    this.draft = on === this.view.on ? null : on;
  };

  #save = (): void => {
    const detail: AdminRulesSaveDetail = { roomsNeedPassword: this.draft ?? this.view.on };
    this.dispatchEvent(new CustomEvent("mc-admin-rules-save", { detail, bubbles: true, composed: true }));
  };

  override render() {
    const { label, detail, on, save } = this.view;
    const { busy, field, error, done } = this.state;
    const shown = this.draft ?? on;
    const mine = field === "roomRules";
    // The row's own title is a small grey caption; here the label is a sentence, so it is drawn beside the switch.
    return html`<div class="row">
        <div class="words">
          <span class="label">${label}</span>
          <span class="detail">${detail}</span>
        </div>
        <mc-switch-row
          tabindex="0"
          onpaper
          aria-label=${label}
          .state=${shown ? text.network.on : text.network.off}
          .on=${shown}
          .action=${"roomsNeedPassword"}
          @mc-pressed=${this.#press}
        ></mc-switch-row>
      </div>
      <p class="error" role="alert">${mine ? error : ""}</p>
      <p class="done" role="status">${mine && this.draft === null ? done : ""}</p>
      <mc-button kind="primary" tabbable .label=${save} .disabled=${busy} @mc-press=${this.#save}></mc-button>`;
  }
}
