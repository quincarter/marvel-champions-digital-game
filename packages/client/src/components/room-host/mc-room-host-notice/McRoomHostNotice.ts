import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McRoomHostNoticeStyles } from "./mc-room-host-notice.styles.js";
import {
  ROOM_HOST_NOTICE_EVENT,
  secondsUntil,
  type RoomHostNoticeDetail,
  type RoomHostNoticeModel,
} from "./mc-room-host-notice.types.js";

/** How often the countdown looks at the clock. */
const TICK_MS = 500;

/**
 * # Room host notice
 * The hand-over line drawn over the live table (#884): "The host left." with a countdown to when claims open and then
 * "Host this game" (when this device may claim), "Handing over hosting...", the offer "Take over hosting?" with a Decline,
 * and, for a few seconds after a change, "Ana is hosting now." A compact cousin of `mc-lobby-host-banner` (which fills a
 * lobby page); the same words arrive translated. `claimsFrom` is `Date.now()` ms on this device's clock, and the element
 * keeps its own tick so the count and the button come and go without the scene redrawing.
 *
 * @element mc-room-host-notice
 * @prop model - The notice (`RoomHostNoticeModel`); null draws nothing and sets `hidden`.
 * @attr kind - Mirrors `model.kind` for the stylesheet.
 * @fires mc-room-host-notice - `{ action: "claim" | "decline" }` from the buttons (bubbles, composed).
 */
export class McRoomHostNotice extends LitElement {
  static override styles = [ThemeStyles, McRoomHostNoticeStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    kind: { type: String, reflect: true },
    _now: { state: true },
  };

  declare model: RoomHostNoticeModel | null;
  declare kind: string;
  declare _now: number;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.model = null;
    this.kind = "";
    this._now = Date.now();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._now = Date.now();
  }

  override disconnectedCallback(): void {
    this.#stop();
    super.disconnectedCallback();
  }

  #stop(): void {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
  }

  protected override willUpdate(): void {
    this.kind = this.model?.kind ?? "";
    this.hidden = this.model === null;
    const waiting = this.model?.claimsFrom != null && this.isConnected && this._now < this.model.claimsFrom;
    if (waiting && this.#timer === null) {
      this._now = Date.now();
      this.#timer = setInterval(() => {
        this._now = Date.now();
      }, TICK_MS);
    } else if (!waiting) this.#stop();
  }

  #say(action: RoomHostNoticeDetail["action"]): void {
    this.dispatchEvent(
      new CustomEvent<RoomHostNoticeDetail>(ROOM_HOST_NOTICE_EVENT, {
        detail: { action },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const seconds = secondsUntil(m.claimsFrom, this._now);
    const counting = seconds !== null && seconds > 0;
    const claimOpen = m.claimsFrom !== null && !counting;
    const claim = claimOpen ? m.claim : null;
    return html`<section class="notice" role="status" aria-label=${m.heading}>
      <div class="words">
        <p class="heading">${m.heading}</p>
        ${m.detail ? html`<p class="detail">${m.detail}</p>` : nothing}
        ${counting ? html`<p class="detail">${m.countdown.replace("{seconds}", String(seconds))}</p>` : nothing}
      </div>
      ${
        claim || m.decline
          ? html`<div class="buttons">
              ${
                claim
                  ? html`<mc-button
                      kind="primary"
                      plain
                      .label=${claim}
                      @mc-press=${() => this.#say("claim")}
                    ></mc-button>`
                  : nothing
              }
              ${
                m.decline
                  ? html`<mc-button
                      kind="secondary"
                      plain
                      .label=${m.decline}
                      @mc-press=${() => this.#say("decline")}
                    ></mc-button>`
                  : nothing
              }
            </div>`
          : nothing
      }
    </section>`;
  }
}
