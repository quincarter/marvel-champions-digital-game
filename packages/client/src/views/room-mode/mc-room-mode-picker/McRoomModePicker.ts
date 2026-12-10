import { ThemeStyles, type McDialog } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import {
  roomModeEvent,
  type RoomModeEventDetail,
} from "../../../components/room-mode/shared/room-mode-events.types.js";
import { ROOM_MODE_FEATURE } from "../../../components/room-mode/shared/room-mode-events.feature.js";
import "../../../components/room-mode/mc-room-mode-tile/mc-room-mode-tile.js";
import "../../../components/room-mode/mc-room-mode-info/mc-room-mode-info.js";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McRoomModePickerStyles } from "./mc-room-mode-picker.styles.js";
import type { RoomModePickerModel } from "./mc-room-mode-picker.types.js";

/**
 * # Game mode picker (dialog)
 * The room host's "Choose a game mode", over the lobby: four boxes (Standard, Epic, Competitive, Campaign) with their villain art,
 * the info panel of the mode in focus, and Close / Play. A wide dialog sets the boxes at the left and the info beside
 * them; a narrow one stacks the info under the boxes. A tap on a box picks it (a mouse resting on one shows its info
 * first); Play hands the pick back. The body scrolls natively when the screen is short.
 *
 * Focus stops: `mode:<id>` (four), `play`, `cancel`.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-press-card`, `mc-popup-button`).
 *
 * @element mc-room-mode-picker
 * @prop model - `RoomModePickerModel`.
 * @fires mc-room-mode - `pick`, `over`, `play` or `cancel`.
 */
export class McRoomModePicker extends LitElement {
  static override styles = [ThemeStyles, McRoomModePickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomModePickerModel | null;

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
    const key = ownedDialogKey(event, ["play", "cancel"]);
    if (key) this.dispatchEvent(roomModeEvent({ type: key === "play" ? "play" : "cancel" }));
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${1160}
      @mc-dialog-dismiss=${(event: Event) => {
        if (ownedDialogDismiss(event)) this.dispatchEvent(roomModeEvent({ type: "cancel" }));
      }}
      @mc-activate=${this.#activate}
    >
      <div class="layout">
        <div class="tiles">${m.tiles.map((tile) => html`<mc-room-mode-tile .model=${tile}></mc-room-mode-tile>`)}</div>
        <mc-room-mode-info class="info" .model=${m.info}></mc-room-mode-info>
      </div>
      <div slot="footer" class="buttons">
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, {})}
        ${dialogButton(
          {
            key: "play",
            label: m.playLabel,
            kind: "primary",
            ...(m.playDisabled !== undefined ? { disabled: m.playDisabled } : {}),
          },
          {},
        )}
      </div>
    </mc-dialog>`;
  }
}
