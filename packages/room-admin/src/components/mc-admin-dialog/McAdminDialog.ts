import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { type DialogView, type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminDialogStyles } from "./mc-admin-dialog.styles.js";
import "../mc-admin-copy-text/mc-admin-copy-text.js";
import "../mc-admin-form/mc-admin-form.js";
import type { AdminSubmitDetail } from "../mc-admin-form/mc-admin-form.types.js";
import type { AdminAnswerDetail } from "./mc-admin-dialog.types.js";

/**
 * # Admin dialog
 * Asks before something that can't be undone. For a person in a room it also asks whether they can come back. With
 * `view.form` it asks with a form instead, and with `view.secret` it shows something once, to copy.
 *
 * @element mc-admin-dialog
 * @attr error - Why the last yes was refused.
 * @attr state - The form's state, for a dialog with a form.
 * @attr busy - The last yes is on its way.
 * @fires mc-admin-answer - `AdminAnswerDetail`.
 */
export class McAdminDialog extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminDialogStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    error: { type: String },
    busy: { type: Boolean },
    state: { attribute: false },
    block: { state: true },
  };

  declare view: DialogView;
  declare error: string;
  declare busy: boolean;
  declare state: FormState;
  /** What to keep them out of, as ticked here. The server includes the room. */
  declare block: RoomBlockScope | null;

  constructor() {
    super();
    this.error = "";
    this.busy = false;
    this.state = NO_FORM;
    this.block = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    // Only as it opens: a newer view of the same question must not untick anything.
    if (!this.hasUpdated && changed.has("view")) this.block = this.view.blocks?.first ?? null;
  }

  #answer(detail: AdminAnswerDetail): void {
    if (detail.yes && this.busy) return;
    this.dispatchEvent(new CustomEvent("mc-admin-answer", { detail, bubbles: true, composed: true }));
  }

  #cancel = (): void => this.#answer({ yes: false });

  #key = (event: KeyboardEvent): void => {
    // What is shown once is only put away by its button: a stray Escape would lose it.
    if (event.key === "Escape" && !this.view.secret) this.#cancel();
  };

  #submit = (event: CustomEvent<AdminSubmitDetail>): void => {
    event.stopPropagation();
    this.#answer({ yes: true, block: null, values: event.detail.values });
  };

  #tick(scope: RoomBlockScope): void {
    if (scope === "room") this.block = this.block === "room" ? null : "room";
    else this.block = this.block !== "server" ? "server" : this.view.blocks?.room ? "room" : null;
  }

  #blocks() {
    const { blocks } = this.view;
    if (!blocks) return nothing;
    const { room, server } = blocks;
    const others = this.block === "server" ? server.others : this.block === "room" ? (room?.others ?? "") : "";
    const via = this.block === null ? "" : blocks.via;
    return html`${
        room
          ? html`<mc-check-row
              data-block="room"
              wrap
              tabindex="0"
              .name=${room.label}
              .checked=${this.block !== null}
              .locked=${this.block === "server"}
              .action=${"room"}
              @mc-pressed=${() => this.#tick("room")}
            ></mc-check-row>`
          : nothing
      }
      <mc-check-row
        data-block="server"
        wrap
        tabindex="0"
        .name=${server.label}
        .checked=${this.block === "server"}
        .action=${"server"}
        @mc-pressed=${() => this.#tick("server")}
      ></mc-check-row>
      <p class="others" role="status">${[others, via].filter(Boolean).join(" ")}</p>`;
  }

  #form() {
    const { title, button, form } = this.view;
    if (!form) return nothing;
    return html`<mc-admin-form
      caret
      .fields=${form.fields}
      .label=${title}
      .button=${button}
      .state=${this.state}
      @mc-admin-submit=${this.#submit}
    >
      <mc-button slot="start" tabbable .label=${text.dialog.cancel} @mc-press=${this.#cancel}></mc-button>
    </mc-admin-form>`;
  }

  #footer() {
    const { button, form, secret, blocks } = this.view;
    if (form) return nothing;
    if (secret) {
      return html`<div slot="footer" class="actions">
        <mc-button kind="primary" tabbable .label=${button} @mc-press=${this.#cancel}></mc-button>
      </div>`;
    }
    return html`<div slot="footer" class="actions">
      <mc-button tabbable .label=${text.dialog.cancel} @mc-press=${this.#cancel}></mc-button>
      <mc-button
        kind="primary"
        tabbable
        .label=${button}
        .disabled=${this.busy}
        @mc-press=${() => this.#answer({ yes: true, block: blocks && this.block })}
      ></mc-button>
    </div>`;
  }

  override render() {
    const { title, body, secret, form } = this.view;
    return html`<mc-dialog
      .alert=${!form && !secret}
      ?locked=${secret !== undefined}
      .heading=${title}
      .width=${480}
      @mc-dialog-dismiss=${this.#cancel}
      @keydown=${this.#key}
    >
      <div class="body">
        <p>${body}</p>
        ${secret ? html`<mc-admin-copy-text .label=${secret.label} .text=${secret.text}></mc-admin-copy-text>` : nothing}
        ${this.#blocks()} ${this.#form()}
        <p class="error" role="alert">${form ? "" : this.error}</p>
      </div>
      ${this.#footer()}
    </mc-dialog>`;
  }
}
