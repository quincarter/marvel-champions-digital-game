import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRejoinDialogStyles } from "./mc-rejoin-dialog.styles.js";
import { rejoinEvent, type RejoinDialogModel } from "./mc-rejoin-dialog.types.js";

/**
 * # Rejoining (dialog)
 * "Rejoining room ABC123..." (a refreshed page reconnecting to its room) and "Resuming your game..." (a reload loading
 * its save): one line and Cancel (the focus stop `cancel`). Cancel, or a tap on the scrim, says `{ type: "cancel" }`.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
 *
 * @element mc-rejoin-dialog
 * @prop model - `RejoinDialogModel`.
 * @fires mc-rejoin - `{ type: "cancel" }`.
 */
export class McRejoinDialog extends LitElement {
  static override styles = [ThemeStyles, McRejoinDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RejoinDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #dismiss = (event: Event): void => {
    if (ownedDialogDismiss(event)) this.dispatchEvent(rejoinEvent({ type: "cancel" }));
  };

  #activate = (event: Event): void => {
    if (ownedDialogKey(event, ["cancel"])) this.dispatchEvent(rejoinEvent({ type: "cancel" }));
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${480}
      @mc-dialog-dismiss=${this.#dismiss}
      @mc-activate=${this.#activate}
    >
      <p class="line" role="status">${m.line}</p>
      <div slot="footer" class="buttons">
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, m.cancelGlyph ? { cancel: m.cancelGlyph } : {})}
      </div>
    </mc-dialog>`;
  }
}
