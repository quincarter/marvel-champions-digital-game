import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRoomTextDialogStyles } from "./mc-room-text-dialog.styles.js";
import { roomTextEvent, type RoomTextDialogModel } from "./mc-room-text-dialog.types.js";

/**
 * # Room text (dialog)
 * One line of text a room asks for (#1454): a guest's room password, the password a host chooses, a room's name. A dialog
 * with the explanation, one field (the focus stop `field`; `secret` hides what is typed) and Cancel / Continue
 * (`cancel`, `continue`). The field says what was typed and, on Enter, continues; the scene keeps the accepted text and
 * puts the field back to it (`field`'s `restoreValue`). A tap on the scrim cancels. The body scrolls natively on a short
 * screen while the field and the buttons stay put.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
 *
 * @element mc-room-text-dialog
 * @prop model - `RoomTextDialogModel`.
 * @fires mc-room-text - `input`, `continue` or `cancel`.
 */
export class McRoomTextDialog extends LitElement {
  static override styles = [ThemeStyles, McRoomTextDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomTextDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The name field, for the scene's `restoreValue`, its caret and the pad's way out of it. */
  get field(): (HTMLElement & { restoreValue(text: string): void; focusInput(): void; blurInput(): void }) | null {
    return this.renderRoot.querySelector("mc-text-field");
  }

  /** The dialog's native scroller, for the pad's stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<{ scroller: HTMLElement | null } & HTMLElement>("mc-dialog")?.scroller ?? null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${520}
      @mc-dialog-dismiss=${(event: Event) => {
        if (ownedDialogDismiss(event)) this.dispatchEvent(roomTextEvent({ type: "cancel" }));
      }}
      @mc-activate=${(event: Event) => {
        const key = ownedDialogKey(event, ["cancel", "continue"]);
        if (key) this.dispatchEvent(roomTextEvent({ type: key === "cancel" ? "cancel" : "continue" }));
      }}
    >
      <p class="body">${m.body}</p>
      <mc-text-field
        data-stop="field"
        type=${m.secret ? "password" : "text"}
        submits
        .maxLength=${m.maxLength}
        .value=${m.value}
        .placeholder=${m.placeholder}
        @mc-input=${(event: CustomEvent<McInputDetail>) => {
          event.stopPropagation();
          this.dispatchEvent(roomTextEvent({ type: "input", text: event.detail.value }));
        }}
        @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
          event.stopPropagation();
          this.dispatchEvent(roomTextEvent({ type: "continue" }));
        }}
      ></mc-text-field>
      ${m.problem ? html`<p class="problem" role="alert">${m.problem}</p>` : nothing}
      <div slot="footer" class="buttons">
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, m.cancelGlyph ? { cancel: m.cancelGlyph } : {})}
        ${dialogButton({ key: "continue", label: m.continueLabel, kind: "primary" }, {})}
      </div>
    </mc-dialog>`;
  }
}
