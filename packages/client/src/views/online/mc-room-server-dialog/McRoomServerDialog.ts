import { ThemeStyles, type McInputDetail, type McTextField, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRoomServerDialogStyles } from "./mc-room-server-dialog.styles.js";
import { roomServerEvent, type RoomServerDialogModel } from "./mc-room-server-dialog.types.js";

const KEYS = ["official", "custom", "check", "cancel", "save", "account", "code"];

/**
 * # Room server (dialog)
 * Which server hosts online rooms, from Play online, Settings > More and on the way into a room. Official / Custom
 * choice (focus stops `official`, `custom`; left out when a join link named the server), and for Custom the address field (`field`), a Check button (`check`), the notes the check left, a password field (`password`) when the server wants one, and
 * Cancel / Save (`cancel`, `save`). A self-hosted server that asks for an account or a recovery code this device
 * doesn't have adds `need` after the notes: a small heading, its text and full-width stacked actions (`account`,
 * `code`, in reading order, the first primary) that raise `open`. `privacy` is a small muted paragraph at the end of
 * the body. A tap on the scrim cancels. The body scrolls natively on a short screen while the
 * buttons stay put.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
 *
 * @element mc-room-server-dialog
 * @prop model - `RoomServerDialogModel`.
 * @fires mc-room-server - `choose`, `input`, `password`, `check`, `open`, `save` or `cancel`.
 */
export class McRoomServerDialog extends LitElement {
  static override styles = [ThemeStyles, McRoomServerDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomServerDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The field with the caret, else the address field (Custom only), for the scene's caret and the pad's way out of it. */
  get field(): McTextField | null {
    const fields = [...this.renderRoot.querySelectorAll<McTextField>("mc-text-field")];
    return fields.find((field) => field.focused) ?? fields[0] ?? null;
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
    else if (key === "account" || key === "code") this.dispatchEvent(roomServerEvent({ type: "open", where: key }));
    else if (key === "check" || key === "save" || key === "cancel") this.dispatchEvent(roomServerEvent({ type: key }));
  };

  #address(m: RoomServerDialogModel) {
    return html`<mc-text-field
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
    ></mc-text-field>`;
  }

  #check(m: RoomServerDialogModel) {
    return html`<div class="check">
      ${dialogButton(
        {
          key: "check",
          label: m.checkLabel,
          kind: "secondary",
          ...(m.checkDisabled !== undefined ? { disabled: m.checkDisabled } : {}),
        },
        {},
      )}
    </div>`;
  }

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
          ? html`${m.locked ? html`<p class="address">${m.value}</p>` : this.#address(m)}
            ${m.locked && m.password ? nothing : this.#check(m)}`
          : nothing
      }
      ${m.notes.map(
        (note) =>
          html`<p class="note" data-tone=${note.tone} role=${note.tone === "error" ? "alert" : "status"}>
            ${note.text}
          </p>`,
      )}
      ${
        m.need
          ? html`<div class="need">
              <h3>${m.need.title}</h3>
              <p>${m.need.text}</p>
              <div class="actions">
                ${m.need.actions.map((action, i) =>
                  dialogButton({ key: action.key, label: action.label, kind: i === 0 ? "primary" : "secondary" }, {}),
                )}
              </div>
            </div>`
          : nothing
      }
      ${
        custom && m.password
          ? html`<div class="password">
              <span aria-hidden="true">${m.password.label}</span>
              <mc-text-field
                data-stop="password"
                type="password"
                autocomplete="current-password"
                submits
                .label=${m.password.label}
                .maxLength=${m.password.maxLength}
                .value=${m.password.value}
                ?invalid=${m.password.invalid}
                ?disabled=${m.password.disabled}
                @mc-input=${(event: CustomEvent<McInputDetail>) => {
                  event.stopPropagation();
                  this.dispatchEvent(roomServerEvent({ type: "password", text: event.detail.value }));
                }}
                @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
                  event.stopPropagation();
                  this.dispatchEvent(roomServerEvent({ type: "save" }));
                }}
              ></mc-text-field>
            </div>`
          : nothing
      }
      ${m.privacy ? html`<p class="privacy">${m.privacy}</p>` : nothing}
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
