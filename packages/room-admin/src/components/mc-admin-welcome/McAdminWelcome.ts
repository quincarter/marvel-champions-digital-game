import { BaseStyles, BlockStyles, InkTextStyles, type McInputDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminWelcomeSaveDetail } from "./mc-admin-welcome.types.js";
import { McAdminWelcomeStyles } from "./mc-admin-welcome.styles.js";

/**
 * # Admin welcome message
 * What everyone who joins a room is told in its chat (#1454). Nothing is sent until "Save message", which is off while
 * nothing differs from what the server holds; an empty message takes it away. What is being typed stays through the
 * page's refreshes, and through a refusal.
 *
 * @element mc-admin-welcome
 * @attr value - The message as the server holds it, or "".
 * @fires mc-admin-welcome-save - `AdminWelcomeSaveDetail`.
 */
export class McAdminWelcome extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminWelcomeStyles];

  static override properties: PropertyDeclarations = {
    value: { type: String },
    state: { attribute: false },
    draft: { state: true },
  };

  declare value: string;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** What was typed while it differs from what the server holds; null: the same. */
  declare draft: string | null;

  constructor() {
    super();
    this.value = "";
    this.state = NO_FORM;
    this.draft = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    const { attempt, field, error } = this.state;
    // Saved: what the server holds, tidied, is what is shown.
    const saved = before !== undefined && before.attempt !== attempt && field === "welcome" && error === "";
    if (saved || this.draft === this.value) this.draft = null;
  }

  protected override updated(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    const { attempt, field, error } = this.state;
    if (before && before.attempt !== attempt && field === "welcome" && error !== "") {
      this.renderRoot.querySelector("mc-text-field")?.focusInput();
    }
  }

  #type = ({ detail }: CustomEvent<McInputDetail>): void => {
    this.draft = detail.value === this.value ? null : detail.value;
  };

  #save = (): void => {
    if (this.state.busy || this.draft === null) return;
    const detail: AdminWelcomeSaveDetail = { text: this.draft };
    this.dispatchEvent(new CustomEvent("mc-admin-welcome-save", { detail, bubbles: true, composed: true }));
  };

  override render() {
    const t = text.content.welcome;
    const { busy, field, error, done } = this.state;
    const refused = field === "welcome" ? error : "";
    const said = field === "welcome" && this.draft === null ? done : "";
    // The field names itself, so the words around it are for the eye.
    return html`<div class="label" aria-hidden="true">${t.label}</div>
      <mc-text-field
        multiline
        .label=${t.label}
        .description=${refused || t.help}
        .value=${this.draft ?? this.value}
        .invalid=${refused !== ""}
        .disabled=${busy && this.draft !== null}
        @mc-input=${this.#type}
      ></mc-text-field>
      <p class="help" aria-hidden="true">${t.help}</p>
      <p class="error" role="alert">${refused}</p>
      <p class="done" role="status">${said}</p>
      <mc-button
        kind="primary"
        tabbable
        .label=${t.save}
        .disabled=${busy || this.draft === null}
        @mc-press=${this.#save}
      ></mc-button>`;
  }
}
