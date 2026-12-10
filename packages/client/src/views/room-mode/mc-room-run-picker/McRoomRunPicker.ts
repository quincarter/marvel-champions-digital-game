import { ThemeStyles, type McDialog } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import {
  roomModeEvent,
  type RoomModeEventDetail,
} from "../../../components/room-mode/shared/room-mode-events.types.js";
import { ROOM_MODE_FEATURE } from "../../../components/room-mode/shared/room-mode-events.feature.js";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRoomRunPickerStyles } from "./mc-room-run-picker.styles.js";
import type { RoomRunPickerModel } from "./mc-room-run-picker.types.js";

/** The focus stop of a run's Choose button. */
export const runStop = (id: string): string => `run:${id}`;

/**
 * # Campaign run picker (dialog)
 * The room host's "Choose a campaign run", over the lobby after the Campaign mode is picked: one row for each campaign run
 * in progress on this device (its name, box and place, its heroes) with a Choose button, and Close. When there is no
 * list to show, `status` says why (reading, none, could not read); `note` says why the last choice failed. A Choose is a
 * `mc-popup-button` (a tap needs the press and the release on it, so a swipe over the list presses nothing); the body
 * scrolls natively. A stored online copy wears an "Online copy" chip (Choose hosts it: it becomes the device's own run).
 *
 * Focus stops: `run:<id>` for each run, `cancel`.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
 *
 * @element mc-room-run-picker
 * @prop model - `RoomRunPickerModel`.
 * @fires mc-room-mode - `run` (`runId`) or `cancel`.
 */
export class McRoomRunPicker extends LitElement {
  static override styles = [ThemeStyles, McRoomRunPickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomRunPickerModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<RoomModeEventDetail>(this, ROOM_MODE_FEATURE);
  }

  /** The dialog's native scroller, for the pad's stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  #activate = (event: Event): void => {
    const m = this.model;
    if (!m) return;
    const key = ownedDialogKey(event, ["cancel", ...m.rows.map((row) => runStop(row.id))]);
    if (key === "cancel") this.dispatchEvent(roomModeEvent({ type: "cancel" }));
    else if (key) this.dispatchEvent(roomModeEvent({ type: "run", runId: key.slice("run:".length) }));
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${720}
      @mc-dialog-dismiss=${(event: Event) => {
        if (ownedDialogDismiss(event)) this.dispatchEvent(roomModeEvent({ type: "cancel" }));
      }}
      @mc-activate=${this.#activate}
    >
      <p class="intro">${m.intro}</p>
      ${m.status ? html`<p class="status">${m.status}</p>` : nothing}
      <ul>
        ${repeat(
          m.rows,
          (row) => row.id,
          (row) =>
            html`<li class="run">
              <div class="text">
                <span class="name">${row.name}</span>
                ${row.copyChip ? html`<mc-stamp class="chip" tone="ink" label=${row.copyChip}></mc-stamp>` : nothing}
                <span class="detail">${row.detail}</span>
                <span class="heroes">${row.heroes}</span>
              </div>
              ${dialogButton(
                {
                  key: runStop(row.id),
                  label: row.chooseLabel,
                  kind: "primary",
                  ...(row.disabled !== undefined ? { disabled: row.disabled } : {}),
                },
                {},
              )}
            </li>`,
        )}
      </ul>
      ${m.note ? html`<p class="note" role="status">${m.note}</p>` : nothing}
      <div slot="footer" class="buttons">
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, {})}
      </div>
    </mc-dialog>`;
  }
}
