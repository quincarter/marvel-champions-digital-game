import { BaseStyles, BlockStyles, InkTextStyles, type PressDetail } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { type FormState, NO_FORM, type SwitchView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminSwitchStyles } from "./mc-admin-switch.styles.js";
import type { AdminToggleDetail } from "./mc-admin-switch.types.js";

/**
 * # Admin switch
 * A setting that is on or off and saves when pressed. It shows the new state at once, and goes back to what the server
 * says once the answer is in, so a save that failed puts it back. What the save came to is said under it.
 *
 * @element mc-admin-switch
 * @fires mc-admin-toggle - `AdminToggleDetail`.
 */
export class McAdminSwitch extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminSwitchStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    pending: { state: true },
  };

  declare view: SwitchView;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** What was pressed, until the server has answered. */
  declare pending: boolean | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.pending = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    // The answer is in, whichever way it went: what the server holds is what is shown.
    if (this.pending !== null && before && before.attempt !== this.state.attempt) this.pending = null;
    if (changed.has("view") && changed.get("view") !== undefined && this.pending === this.view.on) this.pending = null;
  }

  #press = (event: CustomEvent<PressDetail>): void => {
    event.stopPropagation();
    const { key, on, locked } = this.view;
    if (locked !== "" || this.state.busy || this.pending !== null) return;
    this.pending = !on;
    const detail: AdminToggleDetail = { key, value: !on };
    this.dispatchEvent(new CustomEvent("mc-admin-toggle", { detail, bubbles: true, composed: true }));
  };

  override render() {
    const { key, label, on, detail, note, locked } = this.view;
    const { field, error, done } = this.state;
    const mine = field === key;
    const shown = this.pending ?? on;
    return html`<mc-switch-row
        tabindex="0"
        onpaper
        .titleText=${label}
        .state=${shown ? text.network.on : text.network.off}
        .on=${shown}
        .readonly=${locked !== ""}
        .action=${key}
        @mc-pressed=${this.#press}
      ></mc-switch-row>
      <p class="detail">${detail}</p>
      ${note ? html`<p class="note">${note}</p>` : nothing} ${locked ? html`<p class="locked">${locked}</p>` : nothing}
      <p class="error" role="alert">${mine ? error : ""}</p>
      <p class="done" role="status">${mine && this.pending === null ? done : ""}</p>`;
  }
}
