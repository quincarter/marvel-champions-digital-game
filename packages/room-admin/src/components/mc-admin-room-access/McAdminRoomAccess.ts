import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminSubmitDetail } from "../mc-admin-form/mc-admin-form.types.js";
import "../mc-admin-form/mc-admin-form.js";
import "../mc-admin-panel/mc-admin-panel.js";
import type { AdminRoomChangeDetail } from "./mc-admin-room-access.types.js";
import { McAdminRoomAccessStyles } from "./mc-admin-room-access.styles.js";

type Which = "roomName" | "roomPassword";

/**
 * # Admin room access
 * A room's name and its password (#1454), each in a panel of its own: the name to show beside the code, and whether
 * joining asks for a password. It reports the change asked for and nothing else; the worker checks it and sends it.
 *
 * @element mc-admin-room-access
 * @attr name - The room's name, or "".
 * @attr fallback - What an unnamed room shows as its name; the empty field says it.
 * @attr locked - Joining asks for the room's password.
 * @fires mc-admin-room-change - `AdminRoomChangeDetail`.
 */
export class McAdminRoomAccess extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminRoomAccessStyles];

  static override properties: PropertyDeclarations = {
    name: { type: String },
    fallback: { type: String },
    locked: { type: Boolean },
    state: { attribute: false },
  };

  declare name: string;
  declare fallback: string;
  declare locked: boolean;
  declare state: FormState;
  /** The form that was sent last: only it says what became of the answer. */
  #last: Which | null = null;

  constructor() {
    super();
    this.name = "";
    this.fallback = "";
    this.locked = false;
    this.state = NO_FORM;
  }

  #change(which: Which, detail: AdminRoomChangeDetail): void {
    this.#last = which;
    this.dispatchEvent(new CustomEvent("mc-admin-room-change", { detail, bubbles: true, composed: true }));
  }

  #saveName = (event: CustomEvent<AdminSubmitDetail>): void => {
    event.stopPropagation();
    this.#change("roomName", { name: event.detail.values.roomName ?? "" });
  };

  #savePassword = (event: CustomEvent<AdminSubmitDetail>): void => {
    event.stopPropagation();
    this.#change("roomPassword", { password: event.detail.values.roomPassword ?? "" });
  };

  #removeName = (): void => this.#change("roomName", { name: null });
  #removePassword = (): void => this.#change("roomPassword", { password: null });

  /** The form's state for the form `which`, quiet for the other: they share one answer from the worker. */
  #stateFor(which: Which): FormState {
    const { field } = this.state;
    return this.#last === which && (field === null || field === which)
      ? this.state
      : { ...NO_FORM, attempt: this.state.attempt };
  }

  override render() {
    const t = text.room;
    const { busy, done, attempt } = this.state;
    return html`
      <mc-admin-panel .heading=${t.nameHeading}>
        <p class="note">${t.nameNote}</p>
        <mc-admin-form
          .label=${t.nameHeading}
          .button=${t.saveName}
          .fields=${[
            {
              key: "roomName",
              label: t.nameLabel,
              type: "text",
              autocomplete: "off",
              value: this.name,
              placeholder: this.fallback,
              help: t.nameHelp,
            },
          ]}
          .state=${this.#stateFor("roomName")}
          @mc-admin-submit=${this.#saveName}
        >
          ${
            this.name === ""
              ? ""
              : html`<mc-button
                  slot="start"
                  tabbable
                  .label=${t.removeName}
                  .disabled=${busy}
                  @mc-press=${this.#removeName}
                ></mc-button>`
          }
        </mc-admin-form>
      </mc-admin-panel>
      <mc-admin-panel .heading=${t.passwordHeading}>
        <p class="state">${this.locked ? t.passwordAsked : t.passwordOpen}</p>
        <p class="note">${t.passwordNote}</p>
        ${
          // A saved password leaves the field empty, whatever was typed before it.
          keyed(
            `${this.locked}:${this.#last === "roomPassword" && done ? attempt : 0}`,
            html`<mc-admin-form
              .label=${t.passwordHeading}
              .button=${this.locked ? t.changePassword : t.setPassword}
              .fields=${[
                {
                  key: "roomPassword",
                  label: t.passwordLabel,
                  type: "text",
                  autocomplete: "off",
                  help: t.passwordHelp,
                },
              ]}
              .state=${this.#stateFor("roomPassword")}
              @mc-admin-submit=${this.#savePassword}
            >
              ${
                this.locked
                  ? html`<mc-button
                      slot="start"
                      tabbable
                      .label=${t.removePassword}
                      .disabled=${busy}
                      @mc-press=${this.#removePassword}
                    ></mc-button>`
                  : ""
              }
            </mc-admin-form>`,
          )
        }
      </mc-admin-panel>
    `;
  }
}
