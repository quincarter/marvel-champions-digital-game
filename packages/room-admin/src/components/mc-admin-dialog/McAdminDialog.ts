import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import type { DialogView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminDialogStyles } from "./mc-admin-dialog.styles.js";
import type { AdminAnswerDetail } from "./mc-admin-dialog.types.js";

/**
 * # Admin dialog
 * Asks before something that can't be undone. For a person it also asks whether they can come back.
 *
 * @element mc-admin-dialog
 * @attr error - Why the last yes was refused.
 * @attr busy - The last yes is on its way.
 * @fires mc-admin-answer - `AdminAnswerDetail`.
 */
export class McAdminDialog extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminDialogStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    error: { type: String },
    busy: { type: Boolean },
    block: { state: true },
  };

  declare view: DialogView;
  declare error: string;
  declare busy: boolean;
  /** What to keep them out of, as ticked here. The server includes the room. */
  declare block: RoomBlockScope | null;

  constructor() {
    super();
    this.error = "";
    this.busy = false;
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
    if (event.key === "Escape") this.#cancel();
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

  override render() {
    const { title, body, button } = this.view;
    return html`<mc-dialog
      alert
      .heading=${title}
      .width=${480}
      @mc-dialog-dismiss=${this.#cancel}
      @keydown=${this.#key}
    >
      <div class="body">
        <p>${body}</p>
        ${this.#blocks()}
        <p class="error" role="alert">${this.error}</p>
      </div>
      <div slot="footer" class="actions">
        <mc-button tabbable .label=${text.dialog.cancel} @mc-press=${this.#cancel}></mc-button>
        <mc-button
          kind="primary"
          tabbable
          .label=${button}
          .disabled=${this.busy}
          @mc-press=${() => this.#answer({ yes: true, block: this.view.blocks && this.block })}
        ></mc-button>
      </div>
    </mc-dialog>`;
  }
}
