import { BaseStyles, BlockStyles, InkTextStyles, type McInputDetail, type PressDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import type { AdminRoomLimit } from "../../api/admin-api.types.js";
import { type FormState, NO_FORM, type RoomLimitView, type RoomRulesView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminRulesSaveDetail } from "./mc-admin-room-rules.types.js";
import { McAdminRoomRulesStyles } from "./mc-admin-room-rules.styles.js";

/**
 * # Admin room rules
 * The rules every new room starts with (#1454): whether a host must choose a password, and three numbers (people in a
 * room, rooms a network opens a day, room code lookups an hour). Nothing is sent until "Save rules", which sends the
 * switch and the numbers together and is off while nothing differs from what the server holds. A number the environment
 * sets is shown with what sets it and can't be edited. Once the server has answered, what it holds is what is shown; a
 * refused number keeps what was typed, with the reason under it.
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
    typed: { state: true },
  };

  declare view: RoomRulesView;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** What the switch shows while it differs from what the server holds; null: the same. */
  declare draft: boolean | null;

  /** What was typed in a number's field while it differs from what the server holds. */
  declare typed: Readonly<Partial<Record<AdminRoomLimit, string>>>;

  constructor() {
    super();
    this.state = NO_FORM;
    this.draft = null;
    this.typed = {};
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("view") as RoomRulesView | undefined;
    // The server's answer came in: what it holds is what is shown.
    if (before && before.on !== this.view.on) this.draft = null;
    const state = changed.get("state") as FormState | undefined;
    if (state && state.attempt !== this.state.attempt && this.state.field === "roomRules") {
      this.draft = null;
      // Saved: what the server holds is what is shown.
      if (this.state.error === "") this.typed = {};
    }
    // A number the server now holds is no longer a change.
    if (before)
      this.typed = Object.fromEntries(Object.entries(this.typed).filter(([key, text]) => text !== this.#held(key)));
  }

  protected override updated(changed: PropertyValues): void {
    const state = changed.get("state") as FormState | undefined;
    const { field } = this.state;
    if (state && state.attempt !== this.state.attempt && field && field !== "roomRules") {
      this.renderRoot.querySelector<HTMLElementTagNameMap["mc-text-field"]>(`[data-key="${field}"]`)?.focusInput();
    }
  }

  #held(key: string): string | undefined {
    return this.view.limits.find((limit) => limit.key === key)?.value;
  }

  get #changed(): boolean {
    return this.draft !== null || Object.keys(this.typed).length > 0;
  }

  #type(limit: RoomLimitView, { detail }: CustomEvent<McInputDetail>): void {
    if (this.state.busy) return;
    const { [limit.key]: _gone, ...rest } = this.typed;
    this.typed = detail.value === limit.value ? rest : { ...rest, [limit.key]: detail.value };
  }

  #press = (event: CustomEvent<PressDetail>): void => {
    event.stopPropagation();
    if (this.state.busy) return;
    const on = !(this.draft ?? this.view.on);
    this.draft = on === this.view.on ? null : on;
  };

  #save = (): void => {
    if (this.state.busy || !this.#changed) return;
    const detail: AdminRulesSaveDetail = { roomsNeedPassword: this.draft ?? this.view.on, limits: this.typed };
    this.dispatchEvent(new CustomEvent("mc-admin-rules-save", { detail, bubbles: true, composed: true }));
  };

  #limit(limit: RoomLimitView) {
    const { key, label, detail, value, locked } = limit;
    const { field, error } = this.state;
    const refused = field === key ? error : "";
    const note = locked ? `${detail} ${locked}` : detail;
    return html`<div class="row limit">
        <div class="words">
          <span class="label">${label}</span>
          <span class="detail">${detail}</span>
          ${locked ? html`<span class="detail locked">${locked}</span>` : ""}
        </div>
        <mc-text-field
          class=${locked ? "number locked" : "number"}
          data-key=${key}
          .label=${label}
          .description=${refused || note}
          .value=${this.typed[key] ?? value}
          .inputMode=${"numeric"}
          .submits=${true}
          .invalid=${refused !== ""}
          .disabled=${locked !== "" || this.state.busy}
          @mc-input=${(event: CustomEvent<McInputDetail>) => this.#type(limit, event)}
          @mc-submit=${this.#save}
        ></mc-text-field>
      </div>
      <p class="error" role="alert">${refused}</p>`;
  }

  override render() {
    const { label, detail, on, save, limits } = this.view;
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
      ${limits.map((limit) => this.#limit(limit))}
      <p class="error" role="alert">${mine ? error : ""}</p>
      <p class="done" role="status">${mine && !this.#changed ? done : ""}</p>
      <mc-button
        kind="primary"
        tabbable
        .label=${save}
        .disabled=${busy || !this.#changed}
        @mc-press=${this.#save}
      ></mc-button>`;
  }
}
