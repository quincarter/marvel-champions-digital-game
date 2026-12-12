import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRoomServerDialogStyles } from "./mc-room-server-dialog.styles.js";
import { roomServerEvent, type RoomServerDialogModel } from "./mc-room-server-dialog.types.js";

const KEYS = ["official", "custom", "check", "cancel", "save"];

/**
 * # Room server (dialog)
 * Which server hosts online rooms, from Play online, Settings > More and on the way into a room. Official / Custom
 * choice (focus stops `official`, `custom`; left out when a join link named the server), and for Custom the address field (`field`), a Check button (`check`), the notes the check left, and
 * Cancel / Save (`cancel`, `save`). A tap on the scrim cancels. The body scrolls natively on a short screen while the
 * buttons stay put.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
 *
 * @element mc-room-server-dialog
 * @prop model - `RoomServerDialogModel`.
 * @fires mc-room-server - `choose`, `input`, `check`, `save` or `cancel`.
 */
export class McRoomServerDialog extends LitElement {
  static override styles = [ThemeStyles, McRoomServerDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomServerDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The address field (Custom only), for the scene's caret and the pad's way out of it. */
  get field(): (HTMLElement & { restoreValue(text: string): void; focusInput(): void; blurInput(): void }) | null {
    return this.renderRoot.querySelector("mc-text-field");
  }

  /** The dialog's native scroller, for the pad's stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<{ scroller: HTMLElement | null } & HTMLElement>("mc-dialog")?.scroller ?? null;
  }

  #activate = (event: Event): void => {
    const key = ownedDialogKey(event, KEYS);
    const m = this.model;
    if (!key || !m) return;
    if (key === "official" || key === "custom") this.dispatchEvent(roomServerEvent({ type: "choose", mode: key }));
    else if (key === "check" || key === "save" || key === "cancel") this.dispatchEvent(roomServerEvent({ type: key }));
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const custom = m.mode === "custom";
    return html`<mc-dialog
      .heading=${m.title}
      .width=${520}
      @mc-dialog-dismiss=${(event: Event) => {
        if (ownedDialogDismiss(event)) this.dispatchEvent(roomServerEvent({ type: "cancel" }));
      }}
      @mc-activate=${this.#activate}
    >
      <p class="body">${m.body}</p>
      ${
        m.fixed
          ? nothing
          : html`<div class="choices">
              ${dialogButton({ key: "official", label: m.officialLabel, kind: m.mode === "official" ? "primary" : "secondary", selected: !custom }, {})}
              ${dialogButton({ key: "custom", label: m.customLabel, kind: custom ? "primary" : "secondary", selected: custom }, {})}
            </div>`
      }
      ${
        custom
          ? html`<mc-text-field
                data-stop="field"
                submits
                .maxLength=${m.maxLength}
                .value=${m.value}
                .placeholder=${m.placeholder}
                @mc-input=${(event: CustomEvent<McInputDetail>) => {
                  event.stopPropagation();
                  this.dispatchEvent(roomServerEvent({ type: "input", text: event.detail.value }));
                }}
                @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
                  event.stopPropagation();
                  this.dispatchEvent(roomServerEvent({ type: "check" }));
                }}
              ></mc-text-field>
              <div class="check">
                ${dialogButton(
                  {
                    key: "check",
                    label: m.checkLabel,
                    kind: "secondary",
                    ...(m.checkDisabled !== undefined ? { disabled: m.checkDisabled } : {}),
                  },
                  {},
                )}
              </div>`
          : nothing
      }
      ${m.notes.map(
        (note) =>
          html`<p class="note" data-tone=${note.tone} role=${note.tone === "error" ? "alert" : "status"}>
            ${note.text}
          </p>`,
      )}
      <div slot="footer" class="buttons">
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, m.cancelGlyph ? { cancel: m.cancelGlyph } : {})}
        ${dialogButton(
          {
            key: "save",
            label: m.saveLabel,
            kind: "primary",
            ...(m.saveDisabled !== undefined ? { disabled: m.saveDisabled } : {}),
          },
          {},
        )}
      </div>
    </mc-dialog>`;
  }
}
