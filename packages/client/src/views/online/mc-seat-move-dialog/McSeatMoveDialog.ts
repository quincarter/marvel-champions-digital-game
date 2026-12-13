import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, dialogKeys, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McSeatMoveDialogStyles } from "./mc-seat-move-dialog.styles.js";
import { seatMoveEvent, type SeatMoveDialogModel } from "./mc-seat-move-dialog.types.js";

/** Seconds as `m:ss`. */
export const clock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/**
 * # Move to another device / your seat (dialog)
 * The claim code a seat holder shows (the code in the mono face, a QR code of the link, a countdown the element ticks
 * itself) or what happened to the player's seat on another device. Buttons come with the model; a press raises
 * `mc-seat-move` `{ type: "press", key }`, the scrim `{ type: "dismiss" }`. The dialog's body scrolls when it outgrows the screen.
 *
 * Focus stops: each button's key.
 *
 * @element mc-seat-move-dialog
 * @prop model - `SeatMoveDialogModel`.
 * @fires mc-seat-move - `SeatMoveEventDetail`.
 */
export class McSeatMoveDialog extends LitElement {
  static override styles = [ThemeStyles, McSeatMoveDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false }, _now: { state: true } };

  declare model: SeatMoveDialogModel | null;
  declare _now: number;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.model = null;
    this._now = Date.now();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#timer = setInterval(() => {
      if (this.model?.code?.until != null) this._now = Date.now();
    }, 1000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
  }

  /** The dialog's scrolling body, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
  }

  #dismiss = (event: Event): void => {
    if (ownedDialogDismiss(event)) this.dispatchEvent(seatMoveEvent({ type: "dismiss" }));
  };

  #press = (event: Event): void => {
    const m = this.model;
    const key = m ? ownedDialogKey(event, dialogKeys(m.buttons)) : null;
    if (key) this.dispatchEvent(seatMoveEvent({ type: "press", key }));
  };

  #code(m: SeatMoveDialogModel) {
    const code = m.code;
    if (!code) return nothing;
    const remaining = code.until === null ? Infinity : (code.until - Math.max(this._now, Date.now())) / 1000;
    if (remaining <= 0) return html`<p class="status problem" role="status" data-key="expired">${code.expired}</p>`;
    return html`<div class="claim">
        <p class="code" data-key="code">${code.text}</p>
        ${code.qr ? html`<mc-qr-code .rows=${code.qr} .label=${code.qrLabel}></mc-qr-code>` : nothing}
      </div>
      ${code.until === null ? nothing : html`<p class="countdown" data-key="countdown">${code.left(clock(Math.ceil(remaining)))}</p>`}
      ${m.privateNote ? html`<p class="note">${m.privateNote}</p>` : nothing}
      ${m.syncedNote ? html`<p class="note" data-key="synced">${m.syncedNote}</p>` : nothing}`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${480}
      @mc-dialog-dismiss=${this.#dismiss}
      @mc-activate=${this.#press}
    >
      <div class="body">
        ${m.headline ? html`<p class="headline">${m.headline}</p>` : nothing}
        ${m.lines.map((line) => html`<p class="line">${line}</p>`)}
        ${
          m.status
            ? html`<p class=${m.status.problem ? "status problem" : "status"} role="status" data-key="status">
                ${m.status.text}
              </p>`
            : nothing
        }
        ${this.#code(m)}
      </div>
      <div slot="footer" class="buttons">${m.buttons.map((button) => dialogButton(button, m.glyphs))}</div>
    </mc-dialog>`;
  }
}
